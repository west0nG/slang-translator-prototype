"use strict";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function enterFootnotePanel(panel, distance, duration) {
  panel.getAnimations().forEach(animation => animation.cancel());
  const frames = reduceMotion.matches
    ? [{opacity: .7}, {opacity: 1}]
    : [{opacity: .35, translate: "0 " + distance + "px"}, {opacity: 1, translate: "0 0"}];
  panel.animate(frames, {duration: reduceMotion.matches ? 150 : duration, easing: "cubic-bezier(.16, 1, .3, 1)"});
}

class IslandMotion {
  constructor(frame, {collapse, expand}) {
    this.frame = frame;
    this.content = frame.querySelector(".island-content");
    this.collapse = collapse;
    this.expand = expand;
    this.state = "idle";
    this.key = "";
    this.html = "";
    this.drag = null;
    this.ghost = null;
    this.ignoreClickUntil = 0;

    frame.addEventListener("pointerdown", event => this.startDrag(event));
    frame.addEventListener("pointermove", event => this.moveDrag(event));
    frame.addEventListener("pointerup", event => this.endDrag(event));
    frame.addEventListener("pointercancel", event => this.endDrag(event, true));
    frame.addEventListener("lostpointercapture", event => {
      if (event.target === frame) this.endDrag(event, true);
    });
    frame.addEventListener("click", event => {
      if (event.detail && performance.now() < this.ignoreClickUntil) {
        this.ignoreClickUntil = 0;
        event.stopPropagation();
        event.preventDefault();
      }
    }, {capture: true});
  }

  render(state, key, html, {immediate = false, side = 0} = {}) {
    const frame = this.frame;
    const previous = this.state;
    const sameWord = this.key === key;
    if (previous === state && sameWord) {
      if (this.html !== html) this.content.innerHTML = html;
      this.html = html;
      if (immediate) this.resetAnimation();
      return;
    }

    const from = frame.getBoundingClientRect();
    const computed = getComputedStyle(frame);
    const start = {
      width: from.width + "px",
      height: from.height + "px",
      borderRadius: computed.borderRadius,
      transform: computed.transform,
      opacity: computed.opacity
    };
    const oldContentWidth = this.content.getBoundingClientRect().width;
    const animate = !immediate && from.width > 0;
    const reduced = reduceMotion.matches;
    const ghost = animate && !reduced && previous !== "idle" && this.content.childElementCount
      ? this.content.cloneNode(true) : null;

    this.drag = null;
    this.resetAnimation();
    this.state = state;
    this.key = key;
    this.html = html;
    frame.dataset.state = state;
    this.content.innerHTML = html;
    if (!animate) return;
    if (reduced) {
      frame.animate([{opacity: .6}, {opacity: 1}], {duration: 150});
      return;
    }

    const to = frame.getBoundingClientRect();
    const end = {
      width: to.width + "px",
      height: to.height + "px",
      borderRadius: getComputedStyle(frame).borderRadius,
      transform: "none",
      opacity: 1
    };
    this.content.style.width = to.width + "px";

    const changingDetails = sameWord && (state === "detail" || (previous === "detail" && state === "summary"));
    const closing = state === "idle" || state === "peek";
    const duration = closing ? 200 : changingDetails ? 280 : 340;
    const spring = "cubic-bezier(.2, .9, .28, 1.12)";
    const frames = side
      ? [start, {...start, transform: "translateX(" + side * (from.width + 50) + "px)", opacity: 0, offset: .55}, {...end, opacity: 0, offset: .56}, end]
      : [start, end];

    if (ghost) {
      ghost.classList.add("island-ghost");
      ghost.style.width = oldContentWidth + "px";
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      ghost.querySelectorAll("[data-action]").forEach(button => button.removeAttribute("data-action"));
      frame.append(ghost);
      this.ghost = ghost;
      ghost.animate([{opacity: changingDetails ? 0 : .95}, {opacity: 0}], {duration: closing ? 125 : 100, fill: "both"});
    }

    this.content.animate([
      {opacity: changingDetails ? .9 : 0, translate: closing || changingDetails ? "0 0" : "0 5px"},
      {opacity: 1, translate: "0 0"}
    ], {
      delay: closing || changingDetails ? 0 : 90,
      duration: closing ? 160 : 180,
      easing: "ease-out",
      fill: "backwards"
    });
    const animation = frame.animate(frames, {duration, easing: closing ? "ease-out" : spring});
    animation.onfinish = () => {
      this.content.style.removeProperty("width");
      this.ghost?.remove();
      this.ghost = null;
    };
  }

  resetAnimation() {
    this.frame.getAnimations().forEach(animation => animation.cancel());
    this.content.getAnimations().forEach(animation => animation.cancel());
    this.content.style.removeProperty("width");
    this.frame.style.removeProperty("transform");
    this.frame.style.removeProperty("opacity");
    this.ghost?.remove();
    this.ghost = null;
  }

  startDrag(event) {
    if (!event.isPrimary || event.button !== 0 || !["summary", "detail"].includes(this.state)) return;
    if (event.target.closest("button:not(.island-more)")) return;
    const now = performance.now();
    this.drag = {
      id: event.pointerId, originX: event.clientX, originY: event.clientY,
      dx: 0, dy: 0, lastDistance: 0, lastTime: now, velocity: 0, axis: ""
    };
  }

  moveDrag(event) {
    const drag = this.drag;
    if (drag?.id !== event.pointerId) return;
    drag.dx = event.clientX - drag.originX;
    drag.dy = event.clientY - drag.originY;
    const distance = Math.max(Math.abs(drag.dx), Math.abs(drag.dy));
    if (!drag.axis) {
      if (distance < 6) return;
      drag.axis = Math.abs(drag.dx) > Math.abs(drag.dy) ? "x" : "y";
      this.resetAnimation();
      this.frame.setPointerCapture(event.pointerId);
    }
    const travel = drag.axis === "x" ? drag.dx : drag.dy;
    const now = performance.now();
    drag.velocity = (travel - drag.lastDistance) / Math.max(now - drag.lastTime, 1);
    drag.lastDistance = travel;
    drag.lastTime = now;
    if (reduceMotion.matches) return;
    const x = drag.axis === "x" ? drag.dx : 0;
    const y = drag.axis === "y" ? drag.dy * (drag.dy > 0 ? .3 : 1) : 0;
    this.frame.style.transform = "translate(" + x + "px, " + y + "px)";
    this.frame.style.opacity = String(Math.max(.4, 1 - Math.hypot(x, Math.min(0, y)) / 190));
  }

  endDrag(event, cancelled = false) {
    const drag = this.drag;
    if (drag?.id !== event.pointerId) return;
    this.drag = null;
    if (!drag.axis) return;
    this.ignoreClickUntil = performance.now() + 230;
    const travel = drag.axis === "x" ? drag.dx : drag.dy;
    const flick = performance.now() - drag.lastTime < 90 &&
      Math.abs(travel) >= 20 && Math.abs(drag.velocity) > .65 && Math.sign(travel) === Math.sign(drag.velocity);
    if (!cancelled) {
      if (drag.axis === "x" && (Math.abs(travel) >= 80 || flick)) {
        this.collapse(Math.sign(travel));
        return;
      }
      if (drag.axis === "y" && travel < 0 && (travel <= -40 || flick)) {
        this.collapse(0);
        return;
      }
      if (drag.axis === "y" && travel > 45 && this.state === "summary") {
        this.expand();
        return;
      }
    }
    const computed = getComputedStyle(this.frame);
    const start = {transform: computed.transform, opacity: computed.opacity};
    this.resetAnimation();
    if (!reduceMotion.matches) {
      this.frame.animate([start, {transform: "none", opacity: 1}], {
        duration: 200, easing: "cubic-bezier(.17, .9, .3, 1.15)"
      });
    }
  }
}
