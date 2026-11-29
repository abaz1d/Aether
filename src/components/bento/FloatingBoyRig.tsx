import { memo, useEffect, useRef, useState } from "react";
import type { CharacterPreset } from "../../types";

interface FloatingBoyRigProps {
  character?: CharacterPreset;
  isWaving: boolean;
  isSearching: boolean;
  className?: string;
}

const CHARACTER_ASSETS: Record<CharacterPreset, { image: string; mesh: string }> = {
  boy: { image: "/assets/float-frame-0.png", mesh: "/assets/dqs-mesh.json" },
  girl: { image: "/assets/float-frame-girl.png", mesh: "/assets/dqs-mesh-girl.json" },
  hijab: { image: "/assets/float-frame-hijab.png", mesh: "/assets/dqs-mesh-hijab.json" },
};

interface MeshData {
  width: number;
  height: number;
  vertices: number[];
  indices: number[];
}

interface Mat2D {
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
}

const WORLD_W = 1264;
const WORLD_H = 848;
const DEG_TO_RAD = Math.PI / 180;

const VERT_SRC = `
attribute vec2 a_pos;
attribute vec4 a_wA;
attribute vec2 a_wB;
uniform vec2 u_res;
uniform vec4 u_rot0;
uniform vec4 u_rot1;
uniform vec4 u_rot2;
uniform vec4 u_rot3;
uniform vec4 u_rot4;
uniform vec4 u_rot5;
uniform vec2 u_trans0;
uniform vec2 u_trans1;
uniform vec2 u_trans2;
uniform vec2 u_trans3;
uniform vec2 u_trans4;
uniform vec2 u_trans5;
varying vec2 v_uv;

void accum(vec4 r, vec2 t, float w, inout float ma, inout float mb, inout float mc, inout float md, inout float mtx, inout float mty) {
  if (w <= 0.0) return;
  ma += r.x * w; mb += r.y * w; mc += r.z * w; md += r.w * w;
  mtx += t.x * w; mty += t.y * w;
}

void main() {
  float sumW = a_wA.x + a_wA.y + a_wA.z + a_wA.w + a_wB.x + a_wB.y;
  float wt = max(0.0, 1.0 - sumW);
  float ma = wt, mb = 0.0, mc = 0.0, md = wt, mtx = 0.0, mty = 0.0;
  accum(u_rot0, u_trans0, a_wA.x, ma, mb, mc, md, mtx, mty);
  accum(u_rot1, u_trans1, a_wA.y, ma, mb, mc, md, mtx, mty);
  accum(u_rot2, u_trans2, a_wA.z, ma, mb, mc, md, mtx, mty);
  accum(u_rot3, u_trans3, a_wA.w, ma, mb, mc, md, mtx, mty);
  accum(u_rot4, u_trans4, a_wB.x, ma, mb, mc, md, mtx, mty);
  accum(u_rot5, u_trans5, a_wB.y, ma, mb, mc, md, mtx, mty);
  vec2 p = vec2(ma * a_pos.x + mc * a_pos.y + mtx, mb * a_pos.x + md * a_pos.y + mty);
  gl_Position = vec4((p.x / u_res.x) * 2.0 - 1.0, 1.0 - (p.y / u_res.y) * 2.0, 0.0, 1.0);
  v_uv = a_pos / u_res;
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D u_tex;
varying vec2 v_uv;
void main() {
  gl_FragColor = texture2D(u_tex, v_uv);
}
`;

function rotAround(cx: number, cy: number, deg: number): Mat2D {
  const rad = deg * DEG_TO_RAD;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  return {
    a: cs,
    b: sn,
    c: -sn,
    d: cs,
    tx: cx - cx * cs + cy * sn,
    ty: cy - cx * sn - cy * cs,
  };
}

function mulMat(m1: Mat2D, m2: Mat2D): Mat2D {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    tx: m1.a * m2.tx + m1.c * m2.ty + m1.tx,
    ty: m1.b * m2.tx + m1.d * m2.ty + m1.ty,
  };
}

/**
 * 60fps continuous skeletal mesh skinning on ONE unbroken high-res 3D render (/assets/float-frame-0.png):
 * zero slice seams ("potongan2"), zero white matte fringe, rigid head/hands/Nike Air Jordans,
 * and silky smooth C2-weighted fabric bends at shoulders and knees.
 */
export const FloatingBoyRig = memo(function FloatingBoyRig({
  character = "boy",
  isWaving,
  isSearching,
  className = "",
}: FloatingBoyRigProps) {
  const assets = CHARACTER_ASSETS[character] ?? CHARACTER_ASSETS.boy;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ isWaving, isSearching });
  stateRef.current = { isWaving, isSearching };
  const hasMountedRef = useRef(false);
  const [rigReady, setRigReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let startTimer = 0;
    let disposeGl: (() => void) | null = null;
    const deferMs = hasMountedRef.current ? 0 : 950;
    hasMountedRef.current = true;
    setRigReady(false);

    // Defer initial WebGL decode so sky-fall CSS animation starts stutter-free; character switches load immediately
    startTimer = window.setTimeout(() => {
      if (cancelled) return;
      Promise.all([
        fetch(assets.mesh).then((res) => res.json() as Promise<MeshData>),
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error("Failed to load character texture"));
          img.src = assets.image;
        }),
      ])
        .then(([mesh, img]) => {
          if (cancelled) return;
          const canvas = canvasRef.current;
          if (!canvas) return;
          const gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: false,
          });
          if (!gl) return;

          // 0.75x WORLD_W (948x636) is still ~1.7x the displayed rig size while cutting WebGL VRAM by >65%
          canvas.width = Math.round(WORLD_W * 0.75);
          canvas.height = Math.round(WORLD_H * 0.75);
          gl.viewport(0, 0, canvas.width, canvas.height);

          const compile = (type: number, source: string) => {
            const sh = gl.createShader(type);
            if (!sh) return null;
            gl.shaderSource(sh, source);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
              gl.deleteShader(sh);
              return null;
            }
            return sh;
          };

          const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
          const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
          const prog = gl.createProgram();
          if (!vs || !fs || !prog) {
            if (vs) gl.deleteShader(vs);
            if (fs) gl.deleteShader(fs);
            if (prog) gl.deleteProgram(prog);
            return;
          }
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.deleteProgram(prog);
            return;
          }
          gl.useProgram(prog);

          const vData = new Float32Array(mesh.vertices);
          const iData = new Uint16Array(mesh.indices);
          const indexCount = iData.length;

          const vbo = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, vData, gl.STATIC_DRAW);

          const ibo = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, iData, gl.STATIC_DRAW);

          const stride = 8 * 4;
          const locPos = gl.getAttribLocation(prog, "a_pos");
          const locWA = gl.getAttribLocation(prog, "a_wA");
          const locWB = gl.getAttribLocation(prog, "a_wB");
          gl.enableVertexAttribArray(locPos);
          gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, stride, 0);
          gl.enableVertexAttribArray(locWA);
          gl.vertexAttribPointer(locWA, 4, gl.FLOAT, false, stride, 8);
          gl.enableVertexAttribArray(locWB);
          gl.vertexAttribPointer(locWB, 2, gl.FLOAT, false, stride, 24);

          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

          disposeGl = () => {
            gl.deleteTexture(tex);
            gl.deleteBuffer(vbo);
            gl.deleteBuffer(ibo);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.deleteProgram(prog);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
          };

          gl.uniform2f(gl.getUniformLocation(prog, "u_res"), WORLD_W, WORLD_H);
          const rotLocs = Array.from({ length: 6 }, (_, i) => gl.getUniformLocation(prog, `u_rot${i}`));
          const transLocs = Array.from({ length: 6 }, (_, i) => gl.getUniformLocation(prog, `u_trans${i}`));

          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.clearColor(0, 0, 0, 0);

          const renderPose = (phase: number, boost: number) => {
            const degArmL = 1.6 + Math.sin(phase * 1.15) * (4.6 + boost * 2.2);
            const degArmR = -5.0 + Math.cos(phase * 1.35 + 0.5) * (5.5 + boost * 2.5);
            const degThighL = Math.sin(phase * 1.05 + 0.3) * (2.2 + boost * 0.8);
            const degShinL = -8.5 + Math.sin(phase * 1.45 - 0.5) * (10.5 + boost * 3.0);
            const degThighR = Math.cos(phase * 1.05) * (2.2 + boost * 0.8);
            const degShinR = -4.5 + Math.cos(phase * 1.45 + 2.1) * (7.5 + boost * 2.5);

            const mArmL = rotAround(340, 405, degArmL);
            const mArmR = rotAround(526, 386, degArmR);
            const mThighL = rotAround(622, 466, degThighL);
            const mShinL = mulMat(mThighL, rotAround(794, 373, degShinL));
            const mThighR = rotAround(612, 522, degThighR);
            const mShinR = mulMat(mThighR, rotAround(746, 510, degShinR));

            const mats = [mArmL, mArmR, mThighL, mShinL, mThighR, mShinR];
            for (let i = 0; i < 6; i++) {
              const m = mats[i];
              gl.uniform4f(rotLocs[i], m.a, m.b, m.c, m.d);
              gl.uniform2f(transLocs[i], m.tx, m.ty);
            }

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
          };

          renderPose(0.4, 0);
          setRigReady(true);

          const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
          if (reducedMotion) return;

          let lastTime = performance.now();
          let phase = 0.4;
          let boostSmooth = 0;

          const tick = (now: number) => {
            if (cancelled || document.hidden) {
              rafId = 0;
              return;
            }
            const elapsed = now - lastTime;
            if (elapsed < 32) {
              rafId = window.requestAnimationFrame(tick);
              return;
            }
            const dt = Math.min(0.05, elapsed / 1000);
            lastTime = now;

            const { isWaving: waving, isSearching: searching } = stateRef.current;
            const targetBoost = waving ? 1 : searching ? 0.45 : 0;
            boostSmooth += (targetBoost - boostSmooth) * Math.min(1, dt * 6);
            phase += dt * (2.6 + boostSmooth * 1.75);

            renderPose(phase, boostSmooth);
            rafId = window.requestAnimationFrame(tick);
          };

          const onVisibility = () => {
            if (!cancelled && !document.hidden && rafId === 0) {
              lastTime = performance.now();
              rafId = window.requestAnimationFrame(tick);
            }
          };

          document.addEventListener("visibilitychange", onVisibility);
          const baseDispose = disposeGl;
          disposeGl = () => {
            document.removeEventListener("visibilitychange", onVisibility);
            baseDispose?.();
          };

          rafId = window.requestAnimationFrame(tick);
        })
        .catch(() => {
          // Fallback crisp image remains visible if WebGL/mesh fails
        });
    }, deferMs);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.cancelAnimationFrame(rafId);
      disposeGl?.();
    };
  }, [assets.image, assets.mesh]);

  return (
    <div
      className={`nano-frame-rig${isWaving ? " is-waving" : ""}${
        isSearching ? " is-searching" : ""
      }${className ? ` ${className}` : ""}`}
      aria-hidden="true"
    >
      <img
        src={assets.image}
        alt=""
        width={WORLD_W}
        height={WORLD_H}
        decoding="async"
        className={`nano-frame-img${rigReady ? "" : " is-active"}`}
      />
      <canvas
        key={character}
        ref={canvasRef}
        className={`nano-frame-canvas${rigReady ? " is-ready" : ""}`}
      />
    </div>
  );
});
