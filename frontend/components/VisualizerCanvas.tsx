import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { LyricLine, Scene } from '../types';
import { VisualizerRenderer } from '../utils/VisualizerRenderer';

interface VisualizerCanvasProps {
  lyrics: LyricLine[];
  scenes: Scene[];
  currentTime: number;
  width: number;
  height: number;
  isPlaying: boolean;
  analyser: AnalyserNode | null;
  showWatermark?: boolean;
  duration: number;
}

export interface VisualizerHandle {
  getCanvas: () => HTMLCanvasElement | null;
  clearCache: () => void;
}

const VisualizerCanvas = forwardRef<VisualizerHandle, VisualizerCanvasProps>(({
  lyrics,
  scenes,
  currentTime,
  width,
  height,
  isPlaying,
  analyser,
  showWatermark = false,
  duration,
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<VisualizerRenderer | null>(null);
  const reqIdRef = useRef<number>(0);

  // Expose canvas and clearCache for recorder/cleanup
  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
    clearCache: () => rendererRef.current?.clearCache(),
  }));

  // Init Renderer
  useEffect(() => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        rendererRef.current = new VisualizerRenderer(ctx);
      }
    }

    // Cleanup on unmount - clear image cache to free memory
    return () => {
      if (rendererRef.current) {
        rendererRef.current.clearCache();
      }
    };
  }, []);

  // Update Dimensions
  useEffect(() => {
    if (rendererRef.current && width && height) {
      rendererRef.current.setDimensions(width, height);
    }
  }, [width, height]);

  // Preload Images
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.preloadImages(scenes);
    }
  }, [scenes]);

  // Render Loop
  useEffect(() => {
    const loop = () => {
      if (rendererRef.current) {
        rendererRef.current.render(currentTime, lyrics, scenes, analyser, showWatermark, duration);
      }
      reqIdRef.current = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(reqIdRef.current);
  }, [currentTime, lyrics, scenes, analyser]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="w-full h-full object-cover"
    />
  );
});

VisualizerCanvas.displayName = 'VisualizerCanvas';

export default VisualizerCanvas;
