// Authenticator-app (TOTP) second step for the admin account only.
// Recovery if the phone is lost: the owner of the Firebase project's Google account removes the factor.

const APP_NAME = "Doha's anesthesiology";

export function makeAdminMfa({auth, fb}) {
  const el = (tag, props = {}, text) => { const n = Object.assign(document.createElement(tag), props); if (text) n.textContent = text; return n; };
  const codeInput = () => el('input', {className: 'in', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, placeholder: '6-digit code'});
  const codeOf = input => input.value.replace(/\D/g, '');
  const wrong = e => e?.code === 'auth/invalid-verification-code' ? 'Wrong code. Use the current code in your authenticator app.'
    : e?.code === 'auth/too-many-requests' ? 'Too many tries. Wait a minute and try again.'
    : 'Could not check the code. Try again.';

  // Asks for the code after the password was accepted. Resolves once the code is verified.
  function askCode(error, after, onCancel) {
    const resolver = fb.getMultiFactorResolver(auth, error);
    const hint = resolver.hints.find(h => h.factorId === fb.TotpMultiFactorGenerator.FACTOR_ID);
    if (!hint) return Promise.reject(error);
    document.getElementById('mfa-step')?.remove();
    const box = el('div', {id: 'mfa-step'});
    const input = codeInput(), go = el('button', {type: 'button', className: 'go'}, 'Verify code'), msg = el('div', {className: 'amsg'});
    msg.setAttribute('role', 'status');
    box.append(el('label', {className: 'plab'}, 'Code from your authenticator app'), input, go, msg);
    after.after(box);
    input.focus();
    return new Promise((resolve, reject) => {
      async function verify() {
        if (codeOf(input).length !== 6) { msg.textContent = 'Enter the 6-digit code.'; return; }
        go.disabled = true; msg.textContent = '';
        try {
          await resolver.resolveSignIn(fb.TotpMultiFactorGenerator.assertionForSignIn(hint.uid, codeOf(input)));
          box.remove(); resolve();
        } catch (e) {
          if (e?.code === 'auth/invalid-multi-factor-session' || e?.code === 'auth/code-expired') { box.remove(); reject(e); return; }
          msg.textContent = wrong(e); go.disabled = false; input.select();
        }
      }
      go.addEventListener('click', verify);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') verify(); });
      if (onCancel) onCancel(() => { box.remove(); });
    });
  }

  // Profile panel: turn the second step on. Shown to the admin only.
  function mountSetup(host) {
    const user = auth.currentUser;
    if (!user || !host) return;
    host.replaceChildren(el('h3', {style: 'margin:18px 0 2px'}, 'Two-step sign-in'));
    const msg = el('div', {className: 'amsg'}); msg.setAttribute('role', 'status');
    if (fb.multiFactor(user).enrolledFactors.length) {
      host.append(el('div', {className: 'pval'}, 'On. Sign-in asks for a code from your authenticator app.'));
      return;
    }
    const pw = el('input', {className: 'in', type: 'password', autocomplete: 'current-password'});
    const start = el('button', {type: 'button', className: 'go'}, 'Set up authenticator');
    host.append(el('div', {className: 'pval'}, 'Off. Add a code from an authenticator app on your phone.'),
      el('label', {className: 'plab'}, 'Current password'), pw, start, msg);
    start.addEventListener('click', async () => {
      if (!pw.value) { msg.textContent = 'Enter your current password.'; return; }
      start.disabled = true; msg.textContent = '';
      try {
        await fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, pw.value));
        const session = await fb.multiFactor(user).getSession();
        const secret = await fb.TotpMultiFactorGenerator.generateSecret(session);
        pw.value = '';
        await showSecret(host, user, secret);
      } catch (e) {
        start.disabled = false;
        msg.textContent = (e?.code === 'auth/wrong-password' || e?.code === 'auth/invalid-credential') ? 'Current password is wrong.'
          : e?.code === 'auth/operation-not-allowed' ? 'Two-step sign-in is not switched on for this site yet.'
          : 'Could not start the setup. Sign out, sign in and try again.';
      }
    });
  }

  async function showSecret(host, user, secret) {
    const {default: qrcode} = await import('./qr-generator.js');
    const uri = secret.generateQrCodeUrl(user.email, APP_NAME);
    const qr = qrcode(0, 'M'); qr.addData(uri); qr.make();
    const image = el('img', {src: qr.createDataURL(5, 12), alt: 'QR code for your authenticator app', style: 'display:block;max-width:100%;border-radius:8px'});
    const open = el('a', {href: uri}, 'On this phone? Open in your authenticator app');
    const key = el('div', {className: 'pval', style: 'font-family:monospace;word-break:break-all;user-select:text;-webkit-user-select:text'}, secret.secretKey.match(/.{1,4}/g).join(' '));
    const input = codeInput(), done = el('button', {type: 'button', className: 'go'}, 'Turn on two-step sign-in');
    const msg = el('div', {className: 'amsg'}); msg.setAttribute('role', 'status');
    host.replaceChildren(el('h3', {style: 'margin:18px 0 2px'}, 'Two-step sign-in'),
      el('div', {className: 'pval'}, '1. Scan this code with your authenticator app (Google Authenticator or similar).'), image, open,
      el('label', {className: 'plab'}, 'Or type this key into the app. Do not share it or screenshot it.'), key,
      el('label', {className: 'plab'}, '2. Enter the 6-digit code the app shows'), input, done, msg);
    done.addEventListener('click', async () => {
      if (codeOf(input).length !== 6) { msg.textContent = 'Enter the 6-digit code.'; return; }
      done.disabled = true; msg.textContent = '';
      try {
        await fb.multiFactor(user).enroll(fb.TotpMultiFactorGenerator.assertionForEnrollment(secret, codeOf(input)), 'Authenticator app');
        mountSetup(host);
      } catch (e) { done.disabled = false; msg.textContent = wrong(e); input.select(); }
    });
  }

  return {askCode, mountSetup};
}
