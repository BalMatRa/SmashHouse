/**
 * ==========================================================================
 * SMASHHOUSE - LOGIN CONTROLLER (js/login.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const MAX_ATTEMPTS = 5;
  const LOCKOUT_SECONDS = 30;

  const form = document.getElementById('login-form');
  const userInput = document.getElementById('input-username');
  const passInput = document.getElementById('input-password');
  const togglePassBtn = document.getElementById('btn-toggle-password');
  const submitBtn = document.getElementById('btn-login');
  const errorBox = document.getElementById('login-error');
  const noticeBox = document.getElementById('login-notice');

  // Si ya hay sesión activa válida, redirigir a su pantalla
  const existingSession = SHAuth.getSession();
  if (existingSession) {
    window.location.href = existingSession.homePage;
    return;
  }

  // Mostrar aviso de redirección si venía de otra pantalla
  const redirectNotice = sessionStorage.getItem('sh_redirect_notice');
  if (redirectNotice) {
    noticeBox.textContent = redirectNotice;
    noticeBox.style.display = 'flex';
    sessionStorage.removeItem('sh_redirect_notice');
  }

  // Mostrar / ocultar contraseña
  togglePassBtn.addEventListener('click', () => {
    const isPassword = passInput.type === 'password';
    passInput.type = isPassword ? 'text' : 'password';
    togglePassBtn.textContent = isPassword ? 'Ocultar' : 'Mostrar';
  });

  // Rellenar con cuentas demo
  document.querySelectorAll('[data-fill-user]').forEach(btn => {
    btn.addEventListener('click', () => {
      userInput.value = btn.dataset.fillUser;
      passInput.value = btn.dataset.fillPass;
      errorBox.style.display = 'none';
    });
  });

  // Control de bloqueo temporal de 30 s tras 5 intentos fallidos
  let lockTimer = null;

  function checkLockout() {
    const lockUntil = parseInt(localStorage.getItem(SH_KEYS.LOCKOUT_UNTIL) || '0', 10);
    const now = Date.now();
    if (lockUntil > now) {
      const remaining = Math.ceil((lockUntil - now) / 1000);
      submitBtn.disabled = true;
      errorBox.textContent = `Demasiados intentos fallidos. Intenta de nuevo en ${remaining} segundos.`;
      errorBox.style.display = 'flex';
      if (!lockTimer) {
        lockTimer = setInterval(() => {
          const left = Math.ceil((lockUntil - Date.now()) / 1000);
          if (left <= 0) {
            clearInterval(lockTimer);
            lockTimer = null;
            localStorage.removeItem(SH_KEYS.LOCKOUT_UNTIL);
            localStorage.setItem(SH_KEYS.LOGIN_ATTEMPTS, '0');
            submitBtn.disabled = false;
            errorBox.style.display = 'none';
          } else {
            errorBox.textContent = `Demasiados intentos fallidos. Intenta de nuevo en ${left} segundos.`;
          }
        }, 500);
      }
      return true;
    }
    return false;
  }

  checkLockout();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (checkLockout()) return;

    const username = userInput.value.trim().toLowerCase();
    const password = passInput.value;

    if (!username || !password) {
      errorBox.textContent = 'Por favor escribe tu usuario y contraseña.';
      errorBox.style.display = 'flex';
      return;
    }

    const inputHash = await SHAuth.sha256(password);
    let matchedUser = null;

    for (const u of INITIAL_USERS) {
      const validHash = await SHAuth.sha256(u.passwordPlain);
      if (u.username === username && inputHash === validHash) {
        matchedUser = u;
        break;
      }
    }

    if (matchedUser) {
      localStorage.setItem(SH_KEYS.LOGIN_ATTEMPTS, '0');
      localStorage.removeItem(SH_KEYS.LOCKOUT_UNTIL);

      const sessionObj = {
        username: matchedUser.username,
        role: matchedUser.role,
        displayName: matchedUser.displayName,
        homePage: matchedUser.homePage,
        lastActivity: Date.now()
      };
      sessionStorage.setItem(SH_KEYS.SESSION, JSON.stringify(sessionObj));
      window.location.href = matchedUser.homePage;
    } else {
      const attempts = parseInt(localStorage.getItem(SH_KEYS.LOGIN_ATTEMPTS) || '0', 10) + 1;
      localStorage.setItem(SH_KEYS.LOGIN_ATTEMPTS, String(attempts));
      const left = MAX_ATTEMPTS - attempts;

      if (left <= 0) {
        localStorage.setItem(SH_KEYS.LOCKOUT_UNTIL, String(Date.now() + LOCKOUT_SECONDS * 1000));
        checkLockout();
      } else {
        errorBox.textContent = `Usuario o contraseña incorrectos. Te quedan ${left} ${left === 1 ? 'intento' : 'intentos'}.`;
        errorBox.style.display = 'flex';
      }
    }
  });
});