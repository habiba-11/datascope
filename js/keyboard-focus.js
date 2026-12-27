// The focus ring shows only for children who use the Tab key (css/base.css); a tap hides it again.
export function watchKeyboard() {
  const root = document.documentElement;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') root.classList.add('tab-keys');
  });
  document.addEventListener('pointerdown', () => root.classList.remove('tab-keys'));
}
