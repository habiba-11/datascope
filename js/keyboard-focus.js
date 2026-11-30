// Shell layer (Part 67, 30 Nov 2026, Habiba): the ring around the button you are
// on shows only for children who use the Tab key (css/base.css). A tap or click
// hides it again.
export function watchKeyboard() {
  const root = document.documentElement;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') root.classList.add('tab-keys');
  });
  document.addEventListener('pointerdown', () => root.classList.remove('tab-keys'));
}
