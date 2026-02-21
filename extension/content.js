function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForEl(selector, timeoutMs = 10000, intervalMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const el = document.querySelector(selector);
    if (el) return el;
    await sleep(intervalMs);
  }
  throw new Error(`Element not found within ${timeoutMs}ms: ${selector}`);
}

function dispatchInput(el) {
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function isUniqueSelector(selector) {
  try {
    return document.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function safeEscape(value) {
  if (window.CSS && CSS.escape) return CSS.escape(value);
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function buildSelector(el) {
  if (!el || el.nodeType !== 1) return "";

  if (el.id) {
    const idSel = `#${safeEscape(el.id)}`;
    if (isUniqueSelector(idSel)) return idSel;
  }

  const attrs = ["data-testid", "data-test", "data-qa", "name", "aria-label"];
  for (const attr of attrs) {
    const val = el.getAttribute(attr);
    if (val) {
      const sel = `[${attr}="${safeEscape(val)}"]`;
      if (isUniqueSelector(sel)) return sel;
    }
  }

  const path = [];
  let node = el;
  while (node && node.nodeType === 1 && node !== document.body) {
    const tag = node.tagName.toLowerCase();
    let selector = tag;

    const classList = Array.from(node.classList || []).filter(Boolean);
    if (classList.length) {
      const classSel = classList.slice(0, 2).map((c) => `.${safeEscape(c)}`).join("");
      if (classSel) selector += classSel;
    }

    if (!isUniqueSelector(selector)) {
      let index = 1;
      let sibling = node;
      while ((sibling = sibling.previousElementSibling)) {
        if (sibling.tagName.toLowerCase() === tag) index += 1;
      }
      selector = `${tag}:nth-of-type(${index})`;
    }

    path.unshift(selector);
    const joined = path.join(" > ");
    if (isUniqueSelector(joined)) return joined;

    node = node.parentElement;
  }

  return path.join(" > ");
}

async function doClick(step) {
  const el = await waitForEl(step.selector);
  el.scrollIntoView({ block: "center", inline: "center" });
  el.focus?.();
  el.click();
}

async function doType(step) {
  const el = await waitForEl(step.selector);
  el.scrollIntoView({ block: "center", inline: "center" });
  el.focus?.();

  if (step.clear) {
    if ("value" in el) el.value = "";
    if (el.isContentEditable) el.textContent = "";
    dispatchInput(el);
  }

  const text = String(step.text ?? "");
  if ("value" in el) {
    el.value = el.value + text;
  } else if (el.isContentEditable) {
    el.textContent = (el.textContent || "") + text;
  }
  dispatchInput(el);
}

async function doKey(step) {
  const el = await waitForEl(step.selector);
  el.focus?.();
  const key = String(step.key || "Enter");
  const eventInit = { key, bubbles: true };
  el.dispatchEvent(new KeyboardEvent("keydown", eventInit));
  el.dispatchEvent(new KeyboardEvent("keypress", eventInit));
  el.dispatchEvent(new KeyboardEvent("keyup", eventInit));
}

function findMatchingEnd(steps, startIndex) {
  let depth = 0;
  for (let i = startIndex; i < steps.length; i += 1) {
    const t = steps[i]?.type;
    if (t === "loop") depth += 1;
    if (t === "endloop") {
      if (depth === 0) return i;
      depth -= 1;
    }
  }
  return -1;
}

async function runSteps(steps) {
  const loopStack = [];
  let i = 0;
  while (i < steps.length) {
    const step = steps[i];
    if (!step || !step.type) {
      throw new Error("Each step must include a type.");
    }

    if (step.type === "loop") {
      const count = Math.floor(Number(step.count ?? 1));
      if (!Number.isFinite(count) || count < 0) {
        throw new Error("Loop count must be a non-negative number.");
      }
      if (count === 0) {
        const endIndex = findMatchingEnd(steps, i + 1);
        if (endIndex === -1) throw new Error("Missing endloop.");
        i = endIndex + 1;
        continue;
      }
      loopStack.push({ startIndex: i + 1, remaining: count });
      i += 1;
      continue;
    }

    if (step.type === "endloop") {
      const frame = loopStack[loopStack.length - 1];
      if (!frame) throw new Error("endloop without loop.");
      frame.remaining -= 1;
      if (frame.remaining > 0) {
        i = frame.startIndex;
      } else {
        loopStack.pop();
        i += 1;
      }
      continue;
    }

    if (step.type === "wait") {
      await sleep(Number(step.ms || 0));
      i += 1;
      continue;
    }

    if (step.type === "click") await doClick(step);
    else if (step.type === "type") await doType(step);
    else if (step.type === "key") await doKey(step);
    else throw new Error(`Unknown step type: ${step.type}`);

    const pause = Number(step.delayAfter || 200);
    if (pause > 0) await sleep(pause);
    i += 1;
  }

  if (loopStack.length) {
    throw new Error("Missing endloop.");
  }
}

let captureActive = false;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CAPTURE") {
    if (captureActive) {
      sendResponse({ ok: false, error: "Capture already active." });
      return;
    }

    captureActive = true;

    const onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      cleanup();
      const selector = buildSelector(e.target);
      sendResponse({ ok: true, selector });
    };

    const onKey = (e) => {
      if (e.key === "Escape") {
        cleanup();
        sendResponse({ ok: false, error: "Capture cancelled." });
      }
    };

    function cleanup() {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
      captureActive = false;
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    return true;
  }

  if (message?.type !== "RUN_STEPS") return;

  runSteps(message.steps)
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, error: err.message }));

  return true; // keep channel open for async response
});
