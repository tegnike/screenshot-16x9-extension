const btn = document.getElementById("screenshotBtn");
const status = document.getElementById("status");

btn.addEventListener("click", async () => {
  btn.disabled = true;
  status.textContent = "Resizing...";

  const selected = document.querySelector('input[name="size"]:checked').value;
  const [width, height] = selected.split("x").map(Number);

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const win = await chrome.windows.get(tab.windowId);

    // Inject a script to measure the viewport size and compute chrome offset
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      }),
    });

    const viewport = result.result;
    const chromeWidth = win.width - viewport.viewportWidth;
    const chromeHeight = win.height - viewport.viewportHeight;

    // Resize window so the viewport matches the target size
    await chrome.windows.update(win.id, {
      width: width + chromeWidth,
      height: height + chromeHeight,
    });

    // Wait for resize to settle
    await new Promise((r) => setTimeout(r, 600));

    // Verify actual viewport size after resize
    const [verifyResult] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      }),
    });

    const actual = verifyResult.result;
    if (actual.viewportWidth !== width || actual.viewportHeight !== height) {
      const proceed = confirm(
        `Warning: viewport is ${actual.viewportWidth}x${actual.viewportHeight} (target: ${width}x${height}).\n` +
        `The monitor may be too small for this size.\n\nTake screenshot anyway?`
      );
      if (!proceed) {
        status.textContent = "Cancelled";
        btn.disabled = false;
        return;
      }
    }

    status.textContent = "Capturing...";

    // Capture visible tab
    const dataUrl = await chrome.tabs.captureVisibleTab(win.id, {
      format: "png",
    });

    // Download
    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, 19);
    const filename = `screenshot_${width}x${height}_${timestamp}.png`;

    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    a.click();

    status.textContent = `Saved: ${filename}`;
  } catch (err) {
    status.textContent = `Error: ${err.message}`;
    console.error(err);
  } finally {
    btn.disabled = false;
  }
});
