const whatsappNumber = document.body.dataset.whatsappNumber;

document.querySelectorAll('[data-whatsapp]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!whatsappNumber || whatsappNumber.startsWith('__')) return;
    window.open(`https://wa.me/${whatsappNumber}`, '_blank', 'noopener,noreferrer');
  });
});

const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  const summary = mobileMenu.querySelector('summary');
  mobileMenu.addEventListener('toggle', () => {
    summary.setAttribute('aria-label', mobileMenu.open ? 'Cerrar menú' : 'Abrir menú');
  });
  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => { mobileMenu.open = false; });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileMenu.open) {
      mobileMenu.open = false;
      summary.focus();
    }
  });
}
