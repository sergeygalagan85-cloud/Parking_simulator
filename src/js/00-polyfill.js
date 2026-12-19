 // Полифилл roundRect (Safari < 16)
 if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
   if (typeof r === 'number') r = [r, r, r, r];
   else if (!Array.isArray(r)) r = [0, 0, 0, 0];
   const [tl, tr, br, bl] = r;
   this.moveTo(x + tl, y);
   this.lineTo(x + w - tr, y); this.quadraticCurveTo(x + w, y, x + w, y + tr);
   this.lineTo(x + w, y + h - br); this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
   this.lineTo(x + bl, y + h); this.quadraticCurveTo(x, y + h, x, y + h - bl);
   this.lineTo(x, y + tl); this.quadraticCurveTo(x, y, x + tl, y);
   return this;
  };
 }
