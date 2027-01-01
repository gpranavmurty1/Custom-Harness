/** The background part of the staff pages: it only keeps time. */
self.addEventListener('message', ({ data }: MessageEvent<{ id: number; milliseconds: number }>) => {
  setTimeout(() => {
    // This message goes to the page that started this part, and to nobody else.
    (self as unknown as { postMessage: (id: number) => void }).postMessage(data.id);
  }, data.milliseconds);
});
