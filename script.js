// =======================
// Grab UI
// =======================
const upload = document.getElementById("upload");
const canvasOriginal = document.getElementById("canvasOriginal");
const canvasProcessed = document.getElementById("canvasProcessed");
const ctxO = canvasOriginal.getContext("2d");
const ctxP = canvasProcessed.getContext("2d");

// Smoothing params
const meanCheck = document.getElementById("meanCheck");
const meanBox = document.getElementById("meanBox");
const meanK = document.getElementById("meanK");
const meanKVal = document.getElementById("meanKVal");

const gaussCheck = document.getElementById("gaussCheck");
const gaussBox = document.getElementById("gaussBox");
const gaussK = document.getElementById("gaussK");
const gaussKVal = document.getElementById("gaussKVal");
const gaussSigma = document.getElementById("gaussSigma");
const gaussSigmaVal = document.getElementById("gaussSigmaVal");

const medianCheck = document.getElementById("medianCheck");
const medianBox = document.getElementById("medianBox");
const medianK = document.getElementById("medianK");
const medianKVal = document.getElementById("medianKVal");

const bilateralCheck = document.getElementById("bilateralCheck");
const bilateralBox = document.getElementById("bilateralBox");
const bilateralK = document.getElementById("bilateralK");
const bilateralKVal = document.getElementById("bilateralKVal");
const sigmaS = document.getElementById("sigmaS");
const sigmaSVal = document.getElementById("sigmaSVal");
const sigmaR = document.getElementById("sigmaR");
const sigmaRVal = document.getElementById("sigmaRVal");

// Edge params
const sobelCheck = document.getElementById("sobelCheck");
const sobelBox = document.getElementById("sobelBox");
const sobelDir = document.getElementById("sobelDir");

const prewittCheck = document.getElementById("prewittCheck");
const prewittBox = document.getElementById("prewittBox");
const prewittDir = document.getElementById("prewittDir");

const lapCheck = document.getElementById("lapCheck");

const cannyCheck = document.getElementById("cannyCheck");
const cannyBox = document.getElementById("cannyBox");
const cannyT = document.getElementById("cannyT");
const cannyTVal = document.getElementById("cannyTVal");

// Sharpen params
const unsharpCheck = document.getElementById("unsharpCheck");
const unsharpBox = document.getElementById("unsharpBox");
const unsharpSigma = document.getElementById("unsharpSigma");
const unsharpSigmaVal = document.getElementById("unsharpSigmaVal");
const unsharpAlpha = document.getElementById("unsharpAlpha");
const unsharpAlphaVal = document.getElementById("unsharpAlphaVal");

const lapsharpCheck = document.getElementById("lapsharpCheck");
const lapsharpBox = document.getElementById("lapsharpBox");
const lapsharpLambda = document.getElementById("lapsharpLambda");
const lapsharpLambdaVal = document.getElementById("lapsharpLambdaVal");

// Downloads & modal
const downloadPng = document.getElementById("downloadPng");
const downloadJpg = document.getElementById("downloadJpg");
const modal = document.getElementById("modal");
const modalImg = document.getElementById("modalImg");
const closeModal = document.getElementById("closeModal");

// =======================
// State
// =======================
let img = new Image();
let naturalW = 0, naturalH = 0;  // kích thước ảnh gốc (để scale)
let W = 0, H = 0;                // kích thước canvas đang hiển thị

// =======================
// Helpers
// =======================
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v|0));
const odd = (k) => (k % 2 ? k : k + 1);

// Fit 2 canvas trên một hàng: scale ảnh xuống cho vừa màn hình
function fitCanvases() {
  if (!naturalW || !naturalH) return;

  // mỗi canvas khoảng 45% chiều rộng viewport, tối đa 640px
  const maxPerCanvas = Math.min(Math.floor(window.innerWidth * 0.45), 640);
  const targetW = Math.max(240, Math.min(naturalW, maxPerCanvas));
  const targetH = Math.round(naturalH * targetW / naturalW);

  [canvasOriginal, canvasProcessed].forEach(c => {
    c.width = targetW;
    c.height = targetH;
  });

  W = targetW; H = targetH;
}

// Convolution & các filter (giữ nguyên như bản trước)
function convolve(srcData, w, h, kernel, div=1, offset=0, grayOnly=false) {
  const out = new Uint8ClampedArray(srcData.length);
  const kSize = Math.sqrt(kernel.length) | 0;
  const kHalf = (kSize - 1) / 2;
  for (let y=0; y<h; y++){
    for (let x=0; x<w; x++){
      let r=0,g=0,b=0;
      for (let ky=-kHalf; ky<=kHalf; ky++){
        const yy = clamp(y+ky, 0, h-1);
        for (let kx=-kHalf; kx<=kHalf; kx++){
          const xx = clamp(x+kx, 0, w-1);
          const i = (yy*w + xx)*4;
          const k = kernel[(ky+kHalf)*kSize + (kx+kHalf)];
          r += srcData[i]   * k;
          g += srcData[i+1] * k;
          b += srcData[i+2] * k;
        }
      }
      r = r/div + offset; g = g/div + offset; b = b/div + offset;
      const o = (y*w + x)*4;
      if (grayOnly){
        const gv = clamp(0.299*r + 0.587*g + 0.114*b, 0, 255);
        out[o]=out[o+1]=out[o+2]=gv; out[o+3]=255;
      } else {
        out[o]   = clamp(r, 0, 255);
        out[o+1] = clamp(g, 0, 255);
        out[o+2] = clamp(b, 0, 255);
        out[o+3] = 255;
      }
    }
  }
  return out;
}

// --- Smoothing ---
function boxBlur(src, w, h, k){
  const kernel = Array.from({length:k*k}, () => 1);
  return convolve(src, w, h, kernel, k*k, 0, false);
}
function gaussianKernel(k, sigma){
  const out = []; const c = (k-1)/2; const s2 = 2*sigma*sigma; let sum=0;
  for (let y=-c; y<=c; y++) for (let x=-c; x<=c; x++){
    const val = Math.exp(-(x*x + y*y)/s2);
    out.push(val); sum += val;
  }
  return out.map(v => v/sum);
}
function gaussianBlur(src, w, h, k, sigma){
  const ker = gaussianKernel(k, sigma);
  return convolve(src, w, h, ker, 1, 0, false);
}
function medianBlur(src, w, h, k){
  const out = new Uint8ClampedArray(src.length);
  const c = (k-1)/2;
  for (let y=0; y<h; y++){
    for (let x=0; x<w; x++){
      const winR = [], winG = [], winB = [];
      for (let j=-c; j<=c; j++){
        const yy = clamp(y+j, 0, h-1);
        for (let i=-c; i<=c; i++){
          const xx = clamp(x+i, 0, w-1);
          const p = (yy*w + xx)*4;
          winR.push(src[p]); winG.push(src[p+1]); winB.push(src[p+2]);
        }
      }
      winR.sort((a,b)=>a-b); winG.sort((a,b)=>a-b); winB.sort((a,b)=>a-b);
      const m = (winR.length>>1);
      const o = (y*w + x)*4;
      out[o]   = winR[m]; out[o+1] = winG[m]; out[o+2] = winB[m]; out[o+3] = 255;
    }
  }
  return out;
}
// Bilateral (naive)
function bilateralFilter(src, w, h, k=5, sSpatial=3, sRange=30){
  k = odd(k);
  const out = new Uint8ClampedArray(src.length);
  const c = (k-1)/2;
  const twoSS = 2*sSpatial*sSpatial;
  const twoSR = 2*sRange*sRange;

  for (let y=0; y<h; y++){
    for (let x=0; x<w; x++){
      const o = (y*w + x)*4;
      let rSum=0, gSum=0, bSum=0, wSum=0;

      const r0 = src[o], g0 = src[o+1], b0 = src[o+2];

      for (let j=-c; j<=c; j++){
        const yy = clamp(y+j, 0, h-1);
        for (let i=-c; i<=c; i++){
          const xx = clamp(x+i, 0, w-1);
          const p = (yy*w + xx)*4;

          const dsq = i*i + j*j;
          const wr = Math.exp(-dsq / twoSS);

          const dr = src[p]   - r0;
          const dg = src[p+1] - g0;
          const db = src[p+2] - b0;
          const dcol = (dr*dr + dg*dg + db*db) / 3;
          const wc = Math.exp(-dcol / twoSR);

          const wgt = wr * wc;
          wSum += wgt;
          rSum += src[p]   * wgt;
          gSum += src[p+1] * wgt;
          bSum += src[p+2] * wgt;
        }
      }
      out[o]   = clamp(rSum / wSum, 0, 255);
      out[o+1] = clamp(gSum / wSum, 0, 255);
      out[o+2] = clamp(bSum / wSum, 0, 255);
      out[o+3] = 255;
    }
  }
  return out;
}

// --- Edge ---
function sobel(data, w, h, dir="mag"){
  const kx=[-1,0,1,-2,0,2,-1,0,1], ky=[-1,-2,-1,0,0,0,1,2,1];
  const gx = convolve(data,w,h,kx,1,0,true);
  const gy = convolve(data,w,h,ky,1,0,true);
  const out = new Uint8ClampedArray(data.length);
  for (let i=0;i<data.length;i+=4){
    const x=gx[i], y=gy[i];
    let v = dir==="x" ? x : dir==="y" ? y : Math.hypot(x,y);
    v = clamp(v, 0, 255);
    out[i]=out[i+1]=out[i+2]=v; out[i+3]=255;
  }
  return out;
}
function prewitt(data,w,h,dir="mag"){
  const kx=[-1,0,1,-1,0,1,-1,0,1], ky=[-1,-1,-1,0,0,0,1,1,1];
  const gx = convolve(data,w,h,kx,1,0,true);
  const gy = convolve(data,w,h,ky,1,0,true);
  const out = new Uint8ClampedArray(data.length);
  for (let i=0;i<data.length;i+=4){
    const x=gx[i], y=gy[i];
    let v = dir==="x" ? x : dir==="y" ? y : Math.hypot(x,y);
    v = clamp(v, 0, 255);
    out[i]=out[i+1]=out[i+2]=v; out[i+3]=255;
  }
  return out;
}
function laplacian4(data,w,h){
  const k = [0,-1,0,-1,4,-1,0,-1,0];
  return convolve(data,w,h,k,1,0,true);
}
function cannyLite(data,w,h,th=80){
  const mag = sobel(data,w,h,"mag");
  for (let i=0;i<mag.length;i+=4){
    const v = mag[i] >= th ? 255 : 0;
    mag[i]=mag[i+1]=mag[i+2]=v;
  }
  return mag;
}

// --- Sharpen ---
function unsharp(data,w,h,sigma=1,alpha=1.0){
  const blur = gaussianBlur(data,w,h,5,Math.max(0.1,Number(sigma)));
  const out = new Uint8ClampedArray(data.length);
  for (let i=0;i<data.length;i+=4){
    const mr = data[i]-blur[i], mg=data[i+1]-blur[i+1], mb=data[i+2]-blur[i+2];
    out[i]   = clamp(data[i]   + alpha*mr, 0, 255);
    out[i+1] = clamp(data[i+1] + alpha*mg, 0, 255);
    out[i+2] = clamp(data[i+2] + alpha*mb, 0, 255);
    out[i+3] = 255;
  }
  return out;
}
function laplacianSharpen(data,w,h,lambda=1.0){
  const lap = laplacian4(data,w,h);
  const out = new Uint8ClampedArray(data.length);
  for (let i=0;i<data.length;i+=4){
    out[i]   = clamp(data[i]   - lambda*lap[i], 0, 255);
    out[i+1] = clamp(data[i+1] - lambda*lap[i+1], 0, 255);
    out[i+2] = clamp(data[i+2] - lambda*lap[i+2], 0, 255);
    out[i+3] = 255;
  }
  return out;
}

// =======================
// Upload & draw
// =======================
upload.addEventListener("change", e => {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = ev => { img.src = ev.target.result; };
  reader.readAsDataURL(f);
});
img.onload = () => {
  naturalW = img.width; naturalH = img.height;  // lưu lại kích thước gốc
  fitCanvases();                                 // scale cho vừa khung
  ctxO.drawImage(img, 0, 0, W, H);               // vẽ ảnh gốc đã scale
  processImage();                                 // chạy pipeline trên ảnh đã scale
};

// Co lại khi thay đổi size màn hình
window.addEventListener("resize", () => {
  if (!naturalW || !naturalH) return;
  const raw = ctxO.getImageData(0, 0, W, H); // giữ ảnh hiện tại
  fitCanvases();
  // vẽ lại ảnh gốc (từ img) theo kích thước mới
  ctxO.clearRect(0,0,canvasOriginal.width,canvasOriginal.height);
  ctxO.drawImage(img, 0, 0, W, H);
  processImage();
});

// =======================
// UI binding
// =======================
const bindToggle = (check, box) =>
  check && box && check.addEventListener("change", () => {
    box.style.display = check.checked ? "block" : "none";
    processImage();
  });
const bindValue = (input, span, fmt=v=>v) =>
  input && span && input.addEventListener("input", () => {
    span.textContent = fmt(input.value);
    processImage();
  });

// Toggle/Value bindings
bindToggle(meanCheck, meanBox);
bindToggle(gaussCheck, gaussBox);
bindToggle(medianCheck, medianBox);
bindToggle(bilateralCheck, bilateralBox);
bindToggle(sobelCheck, sobelBox);
bindToggle(prewittCheck, prewittBox);
bindToggle(cannyCheck, cannyBox);
bindToggle(unsharpCheck, unsharpBox);
bindToggle(lapsharpCheck, lapsharpBox);

bindValue(meanK, meanKVal);
bindValue(gaussK, gaussKVal);
bindValue(gaussSigma, gaussSigmaVal, v => Number(v).toFixed(1));
bindValue(medianK, medianKVal);
bindValue(bilateralK, bilateralKVal);
bindValue(sigmaS, sigmaSVal);
bindValue(sigmaR, sigmaRVal);
[sobelDir, prewittDir].forEach(sel => sel && sel.addEventListener("change", processImage));
bindValue(cannyT, cannyTVal);
bindValue(unsharpSigma, unsharpSigmaVal, v => Number(v).toFixed(1));
bindValue(unsharpAlpha, unsharpAlphaVal, v => Number(v).toFixed(1));
bindValue(lapsharpLambda, lapsharpLambdaVal, v => Number(v).toFixed(1));

// =======================
// Pipeline
// =======================
function processImage(){
  if (!W || !H) return;
  // đảm bảo canvas gốc đang hiển thị ảnh đã scale
  ctxO.drawImage(img, 0, 0, W, H);
  const src = ctxO.getImageData(0, 0, W, H);
  let data = new Uint8ClampedArray(src.data);

  // --- Smoothing ---
  if (meanCheck?.checked)      data = boxBlur(data, W, H, odd(+meanK.value || 3));
  if (gaussCheck?.checked)     data = gaussianBlur(data, W, H, odd(+gaussK.value || 5), Math.max(0.1, +gaussSigma.value || 1));
  if (medianCheck?.checked)    data = medianBlur(data, W, H, odd(+medianK.value || 3));
  if (bilateralCheck?.checked) data = bilateralFilter(data, W, H, odd(+bilateralK.value || 5), +sigmaS.value || 3, +sigmaR.value || 30);

  // --- Edge ---
  if (sobelCheck?.checked)     data = sobel(data, W, H, sobelDir.value || "mag");
  if (prewittCheck?.checked)   data = prewitt(data, W, H, prewittDir.value || "mag");
  if (lapCheck?.checked)       data = laplacian4(data, W, H);
  if (cannyCheck?.checked)     data = cannyLite(data, W, H, +cannyT.value || 80);

  // --- Sharpen ---
  if (unsharpCheck?.checked)   data = unsharp(data, W, H, +unsharpSigma.value || 1, +unsharpAlpha.value || 1);
  if (lapsharpCheck?.checked)  data = laplacianSharpen(data, W, H, +lapsharpLambda.value || 1);

  ctxP.putImageData(new ImageData(data, W, H), 0, 0);
}

// =======================
// Download & Zoom
// =======================
downloadPng.addEventListener("click", () => {
  const a = document.createElement("a");
  a.download = "processed.png";
  a.href = canvasProcessed.toDataURL("image/png");
  a.click();
});
downloadJpg.addEventListener("click", () => {
  const a = document.createElement("a");
  a.download = "processed.jpg";
  a.href = canvasProcessed.toDataURL("image/jpeg", 0.92);
  a.click();
});
document.querySelectorAll(".zoomable").forEach(c => {
  c.addEventListener("click", () => {
    modal.style.display = "block";
    modalImg.src = c.toDataURL();
  });
});
closeModal.addEventListener("click", () => modal.style.display = "none");
window.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });
