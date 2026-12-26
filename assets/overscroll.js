/* 阻止页首/页尾继续拉动时的橡皮筋拉伸与下拉刷新 */
(function () {
  'use strict';
  if (!('ontouchstart' in window)) return;

  var startY = null;

  document.addEventListener('touchstart', function (e) {
    startY = e.touches.length === 1 ? e.touches[0].clientY : null;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (startY === null || e.touches.length !== 1) return;

    var dy = e.touches[0].clientY - startY;
    var scroller = document.scrollingElement || document.documentElement;
    var atTop = scroller.scrollTop <= 0;
    var atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;

    if ((atTop && dy > 0) || (atBottom && dy < 0)) {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });
})();
