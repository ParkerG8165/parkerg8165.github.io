document.addEventListener('DOMContentLoaded', () => {
  const phoneEmoji = '☎️';
  const BANK_TOTAL = 20;
  let currentSlot = 0, foundNumber = null, dragState = null, shapeTimer = null;

  const savedSlots = Array.from({ length: 10 }, () => null);
  const bankSlots = Array.from(document.querySelectorAll('#bank-grid .bank-slot'));
  const slotButtons = Array.from(document.querySelectorAll('.digit-slot'));
  const slotTitle = document.getElementById('active-slot-label');
  const shapeLabel = document.getElementById('detected-shape');
  const submitLabel = document.getElementById('submit-num-label');
  const canvasBox = document.getElementById('emoji-canvas');
  const stampLayer = document.getElementById('emoji-layer');
  const bankSidebar = document.getElementById('emoji-bank');
  const bankCountPill = document.getElementById('bank-count');
  const wipeBtn = document.getElementById('clear-btn');
  const sendDigitBtn = document.getElementById('submit-digit-btn');
  const submittedNotice = document.getElementById('submitted-notice');

  const MIN_EMOJI_COUNT = {
    '0': 4,
    '1': 4,
    '2': 4,
    '3': 5,
    '4': 5,
    '5': 5,
    '6': 5,
    '7': 5,
    '8': 6,
    '9': 5
  };

  const DIGIT_MODELS = {
    '0': [[0.5, 0.04], [0.2, 0.14], [0.8, 0.14], [0.06, 0.5], [0.94, 0.5], [0.2, 0.86], [0.8, 0.86], [0.5, 0.96]],
    '2': [[0.2, 0.08], [0.5, 0.06], [0.82, 0.14], [0.74, 0.38], [0.5, 0.54], [0.26, 0.72], [0.16, 0.92], [0.52, 0.95], [0.85, 0.95]],
    '3': [[0.2, 0.08], [0.5, 0.06], [0.82, 0.15], [0.6, 0.45], [0.48, 0.5], [0.82, 0.58], [0.82, 0.84], [0.5, 0.95], [0.2, 0.9]],
    '4': [[0.16, 0.12], [0.14, 0.34], [0.14, 0.54], [0.48, 0.54], [0.84, 0.54], [0.78, 0.1], [0.78, 0.78], [0.78, 0.96]],
    '5': [[0.8, 0.06], [0.5, 0.06], [0.2, 0.08], [0.16, 0.32], [0.18, 0.48], [0.5, 0.49], [0.8, 0.58], [0.8, 0.85], [0.5, 0.95], [0.18, 0.9]],
    '6': [[0.76, 0.07], [0.46, 0.12], [0.2, 0.34], [0.12, 0.62], [0.22, 0.9], [0.54, 0.96], [0.85, 0.86], [0.84, 0.62], [0.52, 0.5], [0.2, 0.54]],
    '7': [[0.15, 0.06], [0.5, 0.06], [0.86, 0.06], [0.74, 0.36], [0.58, 0.66], [0.42, 0.95]],
    '8': [[0.5, 0.05], [0.22, 0.16], [0.78, 0.16], [0.28, 0.38], [0.72, 0.38], [0.5, 0.5], [0.22, 0.66], [0.78, 0.66], [0.18, 0.84], [0.82, 0.84], [0.5, 0.96]],
    '9': [[0.5, 0.05], [0.2, 0.14], [0.8, 0.14], [0.18, 0.36], [0.5, 0.48], [0.84, 0.36], [0.84, 0.68], [0.68, 0.92], [0.36, 0.95]]
  };

  function updateBankCount() {
    const available = bankSlots.filter((slot) => slot.querySelector('.bank-emoji-item')).length;
    if (bankCountPill) bankCountPill.textContent = `${available} / ${BANK_TOTAL}`;
  }

  function createBankItem(index) {
    const item = document.createElement('span');
    item.className = 'bank-emoji-item';
    item.setAttribute('role', 'img');
    item.setAttribute('aria-label', `Telephone emoji ${index + 1}`);
    item.textContent = phoneEmoji;
    return item;
  }

  function bindBankSlot(slot, index) {
    slot.style.touchAction = 'none';
    slot.dataset.slotIndex = String(index);
    const item = slot.querySelector('.bank-emoji-item');
    if (item) {
      item.style.touchAction = 'none';
      item.style.cursor = 'grab';
      item.onpointerdown = (e) => beginDragFromBank(e, index);
    }
    slot.classList.toggle('used', !item);
    slot.setAttribute('aria-disabled', item ? 'false' : 'true');
  }

  function resetBank() {
    bankSlots.forEach((slot, i) => {
      if (!slot.querySelector('.bank-emoji-item')) slot.appendChild(createBankItem(i));
      bindBankSlot(slot, i);
    });
    updateBankCount();
  }

  function removeEmojiFromBank(preferredIndex = null) {
    const order = preferredIndex !== null && bankSlots[preferredIndex]
      ? [preferredIndex, ...bankSlots.map((_, i) => i)]
      : bankSlots.map((_, i) => i);
    for (const i of order) {
      const item = bankSlots[i]?.querySelector('.bank-emoji-item');
      if (item) {
        item.remove();
        bindBankSlot(bankSlots[i], i);
        updateBankCount();
        return i;
      }
    }
    return -1;
  }

  function returnEmojiToBank(preferredIndex = null) {
    const target = (preferredIndex !== null && bankSlots[preferredIndex] && !bankSlots[preferredIndex].querySelector('.bank-emoji-item'))
      ? bankSlots[preferredIndex]
      : bankSlots.find((s) => !s.querySelector('.bank-emoji-item'));
    if (target) {
      const idx = bankSlots.indexOf(target);
      target.appendChild(createBankItem(idx));
      bindBankSlot(target, idx);
    }
    updateBankCount();
  }

  function createFloatingEmoji(x, y) {
    const el = document.createElement('span');
    el.textContent = phoneEmoji;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:2.5rem;line-height:1;pointer-events:none;z-index:9999;transform:translate(-50%,-50%) scale(1.12);filter:drop-shadow(0 6px 10px rgba(0,0,0,0.25));user-select:none;`;
    document.body.appendChild(el);
    return el;
  }

  function beginDragFromBank(event, slotIndex) {
    if (!bankSlots[slotIndex]?.querySelector('.bank-emoji-item')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragState = { source: 'bank', bankIndex: slotIndex, floatingEl: createFloatingEmoji(event.clientX, event.clientY), stampEl: null, shiftX: 20, shiftY: 22 };
  }

  function makeStamp(posX, posY, bankIndex = null) {
    if (!stampLayer) return null;
    const stamp = document.createElement('span');
    stamp.className = 'emoji-stamp';
    stamp.textContent = phoneEmoji;
    stamp.style.cssText = `touch-action:none;left:${posX}px;top:${posY}px;`;
    stamp.dataset.bankIndex = bankIndex !== null && bankIndex >= 0 ? String(bankIndex) : '';
    stamp.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = stamp.getBoundingClientRect();
      dragState = { source: 'canvas', stampEl: stamp, bankIndex: stamp.dataset.bankIndex !== '' ? Number(stamp.dataset.bankIndex) : null, floatingEl: null, shiftX: event.clientX - rect.left, shiftY: event.clientY - rect.top };
    });
    stampLayer.appendChild(stamp);
    return stamp;
  }

  const isInsideRect = (x, y, r) => Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  const clampToCanvas = (x, y, r) => ({ x: Math.max(4, Math.min(x, Math.max(4, r.width - 46))), y: Math.max(4, Math.min(y, Math.max(4, r.height - 50))) });

  function scheduleShapeCheck() {
    clearTimeout(shapeTimer);
    shapeTimer = setTimeout(checkShape, 180);
  }

  document.addEventListener('pointermove', (event) => {
    if (!dragState || !canvasBox) return;
    const canvasRect = canvasBox.getBoundingClientRect();
    const bankRect = bankSidebar?.getBoundingClientRect() ?? null;
    if (dragState.source === 'bank' && dragState.floatingEl) {
      dragState.floatingEl.style.left = `${event.clientX}px`;
      dragState.floatingEl.style.top = `${event.clientY}px`;
    } else if (dragState.source === 'canvas' && dragState.stampEl) {
      let x = event.clientX - canvasRect.left - dragState.shiftX;
      let y = event.clientY - canvasRect.top - dragState.shiftY;
      if (!isInsideRect(event.clientX, event.clientY, bankRect)) ({ x, y } = clampToCanvas(x, y, canvasRect));
      dragState.stampEl.style.left = `${x}px`;
      dragState.stampEl.style.top = `${y}px`;
      scheduleShapeCheck();
    }
  });

  function finishPointerDrag(event) {
    if (!dragState || !canvasBox) return;
    const canvasRect = canvasBox.getBoundingClientRect();
    const bankRect = bankSidebar?.getBoundingClientRect() ?? null;

    if (dragState.source === 'bank') {
      dragState.floatingEl?.remove();
      if (isInsideRect(event.clientX, event.clientY, canvasRect)) {
        const removedIdx = removeEmojiFromBank(dragState.bankIndex);
        if (removedIdx !== -1) {
          const { x, y } = clampToCanvas(event.clientX - canvasRect.left - dragState.shiftX, event.clientY - canvasRect.top - dragState.shiftY, canvasRect);
          makeStamp(x, y, removedIdx);
          scheduleShapeCheck();
        }
      }
    } else if (dragState.source === 'canvas' && dragState.stampEl) {
      if (isInsideRect(event.clientX, event.clientY, bankRect) || !isInsideRect(event.clientX, event.clientY, canvasRect)) {
        dragState.stampEl.remove();
        returnEmojiToBank(dragState.bankIndex);
      } else {
        const { x, y } = clampToCanvas(parseFloat(dragState.stampEl.style.left) || 0, parseFloat(dragState.stampEl.style.top) || 0, canvasRect);
        dragState.stampEl.style.left = `${x}px`;
        dragState.stampEl.style.top = `${y}px`;
      }
      scheduleShapeCheck();
    }
    dragState = null;
  }

  document.addEventListener('pointerup', finishPointerDrag);
  document.addEventListener('pointercancel', finishPointerDrag);

  function setDetected(digit) {
    foundNumber = digit !== null && /^[0-9]$/.test(String(digit)) ? String(digit) : null;
    if (shapeLabel) shapeLabel.textContent = foundNumber ?? '—';
    if (submitLabel) submitLabel.textContent = foundNumber ? `#${foundNumber}` : '#?';
  }

  function avgNearestDist(fromPts, toPts) {
    let total = 0;
    for (const [fx, fy] of fromPts) {
      let best = Infinity;
      for (const [tx, ty] of toPts) {
        const d = Math.hypot(fx - tx, fy - ty);
        if (d < best) best = d;
      }
      total += best;
    }
    return total / fromPts.length;
  }

  function checkShape() {
    if (!stampLayer) return;
    const stamps = Array.from(stampLayer.querySelectorAll('.emoji-stamp'));
    const stampCount = stamps.length;
    if (stampCount < 4) return setDetected(null);

    const pts = stamps.map((el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 }));
    const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
    const w = maxX - minX, h = maxY - minY;
    if (h < 42) return setDetected(null);

    if (w / h < 0.25 && stampCount >= MIN_EMOJI_COUNT['1']) {
      const meanX = pts.reduce((a, p) => a + p.x, 0) / pts.length;
      if (Math.max(...pts.map((p) => Math.abs(p.x - meanX))) <= Math.max(44, h * 0.16)) return setDetected('1');
    }

    const norm = pts.map((p) => [
      w > 14 ? (p.x - minX) / w : 0.5,
      (p.y - minY) / h
    ]);

    const hasTop = norm.some(([, y]) => y <= 0.3);
    const hasMid = norm.some(([, y]) => y > 0.28 && y < 0.72);
    const hasBot = norm.some(([, y]) => y >= 0.7);
    const hasLeft = norm.some(([x]) => x <= 0.38);
    const hasRight = norm.some(([x]) => x >= 0.62);

    const topLeft = norm.some(([x, y]) => x <= 0.48 && y <= 0.45);
    const topRight = norm.some(([x, y]) => x >= 0.52 && y <= 0.45);
    const botLeft = norm.some(([x, y]) => x <= 0.48 && y >= 0.55);
    const botRight = norm.some(([x, y]) => x >= 0.52 && y >= 0.55);
    const waistPts = norm.filter(([x, y]) => x > 0.26 && x < 0.74 && y > 0.34 && y < 0.66).length;

    let bestDigit = null, bestPenalty = Infinity;

    for (const [digit, model] of Object.entries(DIGIT_MODELS)) {
      if (stampCount < (MIN_EMOJI_COUNT[digit] ?? 4)) continue;

      const d1 = avgNearestDist(norm, model);
      const d2 = avgNearestDist(model, norm);
      let penalty = d1 * 0.5 + d2 * 0.4;

      if (digit === '0') {
        if (!hasTop || !hasBot || !hasLeft || !hasRight) penalty += 0.28;
        if (waistPts >= 1) penalty += 0.22;
        if (!topRight && !botLeft) penalty += 0.14;
      } else if (digit === '2') {
        if (!hasTop || !hasBot) penalty += 0.14;
        if (!topRight && !hasMid) penalty += 0.12;
        if (!botLeft && !hasBot) penalty += 0.12;
        if (botRight && !botLeft && !hasMid) penalty += 0.1;
      } else if (digit === '3') {
        if (!hasTop || !hasBot) penalty += 0.14;
        if (!hasRight && !hasMid) penalty += 0.12;
        if (botLeft && !topLeft && !hasMid) penalty += 0.1;
      } else if (digit === '4') {
        if (!topLeft || !hasMid || !hasRight) penalty += 0.22;
        if (hasTop && hasBot && hasLeft && hasRight) penalty += 0.16;
      } else if (digit === '5') {
        if (!hasTop || !hasBot) penalty += 0.14;
        if (!topLeft && !hasMid) penalty += 0.12;
        if (!botRight && !hasBot) penalty += 0.12;
        if (topRight && !topLeft && !hasMid) penalty += 0.12;
      } else if (digit === '6') {
        if (!hasMid || !hasBot || !hasLeft || !botLeft || !botRight) penalty += 0.22;
        if (topRight && !botLeft) penalty += 0.18;
      } else if (digit === '7') {
        if (!hasTop || !topRight) penalty += 0.24;
        if (hasMid && hasLeft && botLeft) penalty += 0.2;
      } else if (digit === '8') {
        if (!hasTop || !hasMid || !hasBot) penalty += 0.16;
        if (!hasLeft || !hasRight) penalty += 0.14;
        if (waistPts >= 1 && topLeft && topRight && botLeft && botRight) penalty -= 0.08;
      } else if (digit === '9') {
        if (!hasTop || !hasMid || !topLeft || !topRight || !hasRight) penalty += 0.22;
        if (botLeft && !topRight) penalty += 0.18;
      }

      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestDigit = digit;
      }
    }

    setDetected(bestPenalty <= 0.54 ? bestDigit : null);
  }

  wipeBtn?.addEventListener('click', (event) => {
    event.preventDefault();
    clearTimeout(shapeTimer);
    if (stampLayer) stampLayer.innerHTML = '';
    resetBank();
    setDetected(null);
  });

  function checkAndAutoSubmitPhone() {
    if (savedSlots.some((e) => e === null) || !submittedNotice) return;
    const raw = savedSlots.map((e) => e.digit).join('');
    submittedNotice.textContent = `Phone number submitted: (${raw.slice(0, 3)}) ${raw.slice(3, 6)}-${raw.slice(6, 10)}`;
    submittedNotice.hidden = false;
  }

  sendDigitBtn?.addEventListener('click', () => {
    if (foundNumber === null || !canvasBox || !stampLayer) return;
    clearTimeout(shapeTimer);
    const box = canvasBox.getBoundingClientRect();
    savedSlots[currentSlot] = {
      digit: foundNumber,
      positions: Array.from(stampLayer.querySelectorAll('.emoji-stamp')).map((item) => ({
        px: box.width > 0 ? item.offsetLeft / box.width : 0,
        py: box.height > 0 ? item.offsetTop / box.height : 0,
        bankIndex: item.dataset.bankIndex !== '' ? Number(item.dataset.bankIndex) : null
      }))
    };
    drawSlotMini(currentSlot);
    stampLayer.innerHTML = '';
    resetBank();
    setDetected(null);

    if (savedSlots.every((e) => e !== null)) return checkAndAutoSubmitPhone();
    const after = savedSlots.findIndex((e, i) => i > currentSlot && e === null);
    const nextIdx = after !== -1 ? after : savedSlots.findIndex((e) => e === null);
    if (nextIdx !== -1) pickSlot(nextIdx);
  });

  function drawSlotMini(index) {
    const slot = slotButtons[index];
    const holder = slot?.querySelector('.slot-content');
    if (!holder) return;
    holder.innerHTML = '';
    const entry = savedSlots[index];
    slot.classList.toggle('filled', Boolean(entry));
    if (entry) holder.textContent = entry.digit;
  }

  slotButtons.forEach((slot, index) => {
    slot.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      pickSlot(slot.dataset.slot !== undefined ? Number(slot.dataset.slot) : index);
    });
  });

  function pickSlot(index) {
    clearTimeout(shapeTimer);
    currentSlot = index;
    if (slotTitle) slotTitle.textContent = String(index + 1);
    slotButtons.forEach((slot, i) => {
      const slotIdx = slot.dataset.slot !== undefined ? Number(slot.dataset.slot) : i;
      slot.classList.toggle('active', slotIdx === index);
    });
    if (stampLayer) stampLayer.innerHTML = '';
    resetBank();
    setDetected(null);

    const entry = savedSlots[index];
    if (entry && canvasBox) {
      const box = canvasBox.getBoundingClientRect();
      entry.positions.forEach((pos) => makeStamp(pos.px * box.width, pos.py * box.height, removeEmojiFromBank(pos.bankIndex ?? null)));
      checkShape();
    }
  }

  resetBank();
  pickSlot(0);
});