/**
 * "Get the newest version" for the parents: download the stored app files again.
 * Only app files are replaced. Paintings, recordings and settings (IndexedDB, localStorage) are never touched.
 */
export function updateBox(form: HTMLFormElement) {
  const box = document.createElement('fieldset');
  box.innerHTML = `<legend>به‌روزرسانی</legend><button type="button">🔄 پاک کردن کش و دریافت نسخه‌ی جدید</button>
    <small role="status">نقاشی‌ها، صداها و تنظیمات پاک نمی‌شوند. به اینترنت نیاز دارد.</small>`;
  const button = box.querySelector('button')!, note = box.querySelector('small')!;
  button.onclick = async () => {
    button.disabled = true;
    note.textContent = 'در حال دانلود… کمی صبر کنید.';
    try {
      // Without a connection the stored app is all there is, so nothing is removed before the server answers.
      const page = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' });
      if (!page.ok) throw new Error(String(page.status));
      // pictures, sounds and songs the app stored while it was used
      if ('caches' in window) await caches.delete('shahan-assets');
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.update();
      const worker = registration?.waiting ?? registration?.active;
      if (worker) await new Promise<void>((done, fail) => {
        const channel = new MessageChannel();
        const timer = setTimeout(done, 60000);      // an older worker does not answer
        channel.port1.onmessage = e => { clearTimeout(timer); e.data ? done() : fail(new Error('refresh')); };
        worker.postMessage('refresh', [channel.port2]);
      });
      await fetch(location.pathname, { cache: 'reload' });   // also the browser's own copy of the page
      location.reload();
    } catch {
      note.textContent = 'دریافت نشد. اتصال اینترنت را بررسی کنید.';
      button.disabled = false;
    }
  };
  form.lastElementChild!.before(box);
}
