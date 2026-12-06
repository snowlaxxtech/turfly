'use client';

import * as React from 'react';
import {
  Compass,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Pause,
  Play,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { safeGoogleMapsEmbedUrl } from '@/lib/url-safety';

const VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_yaw;
uniform float u_pitch;
uniform float u_fov;
uniform float u_aspect;
varying vec2 v_uv;

const float PI = 3.14159265359;

void main() {
  float halfH = tan(u_fov * 0.5);
  float halfW = halfH * u_aspect;
  vec3 dir = normalize(vec3(v_uv.x * halfW, v_uv.y * halfH, 1.0));

  float cp = cos(u_pitch);
  float sp = sin(u_pitch);
  vec3 pitched = vec3(
    dir.x,
    dir.y * cp - dir.z * sp,
    dir.y * sp + dir.z * cp
  );

  float cy = cos(u_yaw);
  float sy = sin(u_yaw);
  vec3 world = vec3(
    pitched.x * cy + pitched.z * sy,
    pitched.y,
    -pitched.x * sy + pitched.z * cy
  );

  float lon = atan(world.x, world.z);
  float lat = asin(clamp(world.y, -1.0, 1.0));
  vec2 texCoord = vec2(0.5 + lon / (2.0 * PI), 0.5 - lat / PI);
  gl_FragColor = texture2D(u_tex, texCoord);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function Panorama360Viewer({
  src,
  venueName,
  accent = '#10B981',
}: {
  src: string;
  venueName: string;
  accent?: string;
}) {
  const streetViewEmbed = safeGoogleMapsEmbedUrl(src);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = React.useState(false);
  const [loading, setLoading] = React.useState(!streetViewEmbed);
  const [autoRotate, setAutoRotate] = React.useState(true);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [interacted, setInteracted] = React.useState(false);

  const stateRef = React.useRef({
    yaw: 0,
    pitch: -0.05,
    fov: 1.15,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoRotate: true,
  });

  React.useEffect(() => {
    stateRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  React.useEffect(() => {
    if (streetViewEmbed) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setAutoRotate(false);
      stateRef.current.autoRotate = false;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl =
      canvas.getContext('webgl', { antialias: true, powerPreference: 'default' }) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) {
      setFallbackMode(true);
      setLoading(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      setFallbackMode(true);
      setLoading(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setFallbackMode(true);
      setLoading(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallbackMode(true);
      setLoading(false);
      return;
    }

    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uYaw = gl.getUniformLocation(program, 'u_yaw');
    const uPitch = gl.getUniformLocation(program, 'u_pitch');
    const uFov = gl.getUniformLocation(program, 'u_fov');
    const uAspect = gl.getUniformLocation(program, 'u_aspect');

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let rafId = 0;
    let disposed = false;
    let textureReady = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        textureReady = true;
        setLoading(false);
      } catch {
        setFallbackMode(true);
        setLoading(false);
      }
    };
    img.onerror = () => {
      if (disposed) return;
      setFallbackMode(true);
      setLoading(false);
    };
    img.src = src;

    const render = () => {
      if (disposed) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }

      if (textureReady) {
        if (stateRef.current.autoRotate && !stateRef.current.dragging) {
          stateRef.current.yaw += 0.0022;
        }
        gl.uniform1f(uYaw, stateRef.current.yaw);
        gl.uniform1f(uPitch, stateRef.current.pitch);
        gl.uniform1f(uFov, stateRef.current.fov);
        gl.uniform1f(uAspect, width / height);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [src, streetViewEmbed]);

  if (streetViewEmbed) {
    return (
      <div className="relative h-full w-full min-h-[280px] bg-black">
        <iframe
          src={streetViewEmbed}
          title={`${venueName} 360 Street View tour`}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full border-0"
        />
      </div>
    );
  }

  if (fallbackMode) {
    return (
      <div className="mobile-scroll-x relative h-full w-full min-h-[280px] bg-[#08120e]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${venueName} 360 pitch panorama`}
          loading="lazy"
          decoding="async"
          className="h-full min-w-[180%] max-w-none object-cover"
        />
        <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md">
          <MoveHorizontal className="size-3.5" style={{ color: accent }} aria-hidden />
          Swipe horizontally to pan 360 view
        </span>
      </div>
    );
  }

  const adjustZoom = (delta: number) => {
    stateRef.current.fov = Math.min(1.55, Math.max(0.6, stateRef.current.fov + delta));
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      // iOS Safari may disallow container fullscreen; ignore gracefully.
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full min-h-[280px] select-none overflow-hidden bg-[#060f0c]"
    >
      <canvas
        ref={canvasRef}
        aria-label={`Interactive 360-degree pitch view of ${venueName}. Drag to look around.`}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          stateRef.current.dragging = true;
          stateRef.current.lastX = event.clientX;
          stateRef.current.lastY = event.clientY;
          setAutoRotate(false);
          setInteracted(true);
        }}
        onPointerMove={(event) => {
          if (!stateRef.current.dragging) return;
          const dx = event.clientX - stateRef.current.lastX;
          const dy = event.clientY - stateRef.current.lastY;
          stateRef.current.lastX = event.clientX;
          stateRef.current.lastY = event.clientY;
          stateRef.current.yaw -= dx * 0.0055;
          stateRef.current.pitch = Math.max(
            -1.15,
            Math.min(1.15, stateRef.current.pitch + dy * 0.0045),
          );
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          stateRef.current.dragging = false;
        }}
        onPointerCancel={() => {
          stateRef.current.dragging = false;
        }}
        onWheel={(event) => {
          adjustZoom(event.deltaY > 0 ? 0.08 : -0.08);
        }}
      />

      {loading ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 text-white backdrop-blur-xs">
          <Compass className="size-7 animate-spin" style={{ color: accent }} aria-hidden />
          <span className="text-xs font-bold">Loading 360 pitch view...</span>
        </div>
      ) : null}

      {!loading && !interacted ? (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/65 px-3.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md">
            <MoveHorizontal className="size-3.5" style={{ color: accent }} aria-hidden />
            Drag finger to look around pitch
          </span>
        </div>
      ) : null}

      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          aria-label={autoRotate ? 'Pause 360 rotation' : 'Play 360 rotation'}
          className="grid size-10 place-items-center rounded-xl border border-white/20 bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
        >
          {autoRotate ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.14)}
          aria-label="Zoom in 360 view"
          className="grid size-10 place-items-center rounded-xl border border-white/20 bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
        >
          <ZoomIn className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.14)}
          aria-label="Zoom out 360 view"
          className="grid size-10 place-items-center rounded-xl border border-white/20 bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
        >
          <ZoomOut className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen 360 view'}
          className="hidden size-10 place-items-center rounded-xl border border-white/20 bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85 sm:grid"
        >
          {isFullscreen ? (
            <Minimize2 className="size-4" aria-hidden />
          ) : (
            <Maximize2 className="size-4" aria-hidden />
          )}
        </button>
      </div>
    </div>
  );
}
