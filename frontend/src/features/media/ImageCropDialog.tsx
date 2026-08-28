import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { ModalDialog } from '../../components/ui';
import type { ImageCrop } from './image-crop';

type CropInteraction = { mode: 'move' | 'resize'; handle?: 'nw' | 'ne' | 'sw' | 'se'; clientX: number; clientY: number; crop: ImageCrop };

export function ImageCropDialog({
  source,
  aspectRatio,
  title,
  roundPreview = false,
  busy,
  onCancel,
  onApply,
}: {
  source: string;
  aspectRatio: number;
  title: string;
  roundPreview?: boolean;
  busy: boolean;
  onCancel: () => void;
  onApply: (crop: ImageCrop) => Promise<void>;
}) {
  const [crop, setCrop] = useState<ImageCrop>({ x: 0, y: 0, width: 1, height: 1 });
  const [sourceRatio, setSourceRatio] = useState(aspectRatio);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const interactionRef = useRef<CropInteraction | null>(null);
  const normalizedFrameRatio = aspectRatio / sourceRatio;

  function moveCrop(current: ImageCrop, dx: number, dy: number): ImageCrop {
    return {
      ...current,
      x: Math.max(0, Math.min(1 - current.width, current.x + dx)),
      y: Math.max(0, Math.min(1 - current.height, current.y + dy)),
    };
  }

  function resizeCropFromCorner(current: ImageCrop, handle: NonNullable<CropInteraction['handle']>, requestedWidth: number): ImageCrop {
    const west = handle.endsWith('w');
    const north = handle.startsWith('n');
    const anchorX = west ? current.x + current.width : current.x;
    const anchorY = north ? current.y + current.height : current.y;
    const maximumWidthX = west ? anchorX : 1 - anchorX;
    const maximumHeight = north ? anchorY : 1 - anchorY;
    const maximumWidth = Math.min(maximumWidthX, maximumHeight * normalizedFrameRatio);
    const minimumWidth = Math.min(0.12, maximumWidth);
    const width = Math.max(minimumWidth, Math.min(maximumWidth, requestedWidth));
    const height = width / normalizedFrameRatio;
    return { x: west ? anchorX - width : anchorX, y: north ? anchorY - height : anchorY, width, height };
  }

  function handleFrameKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    setCrop((current) => moveCrop(current, dx, dy));
  }

  function handleResizeKeyDown(event: React.KeyboardEvent<HTMLSpanElement>, handle: NonNullable<CropInteraction['handle']>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const direction = event.key.replace('Arrow', '').toLowerCase();
    const grows = (direction === 'left' && handle.endsWith('w'))
      || (direction === 'right' && handle.endsWith('e'))
      || (direction === 'up' && handle.startsWith('n'))
      || (direction === 'down' && handle.startsWith('s'));
    const step = event.shiftKey ? 0.05 : 0.01;
    setCrop((current) => resizeCropFromCorner(current, handle, current.width + (grows ? step : -step)));
  }

  function updateCropPercentage(field: 'x' | 'y' | 'width', percentage: number) {
    if (!Number.isFinite(percentage)) return;
    const value = percentage / 100;
    setCrop((current) => {
      if (field === 'x') return { ...current, x: Math.max(0, Math.min(1 - current.width, value)) };
      if (field === 'y') return { ...current, y: Math.max(0, Math.min(1 - current.height, value)) };
      const maximumWidth = Math.min(1, normalizedFrameRatio);
      const minimumWidth = Math.min(0.12, maximumWidth);
      const width = Math.max(minimumWidth, Math.min(maximumWidth, value));
      const height = width / normalizedFrameRatio;
      return {
        x: Math.min(current.x, 1 - width),
        y: Math.min(current.y, 1 - height),
        width,
        height,
      };
    });
  }

  function initializeCrop(image: HTMLImageElement) {
    const nextSourceRatio = image.naturalWidth / image.naturalHeight;
    const ratio = aspectRatio / nextSourceRatio;
    setSourceRatio(nextSourceRatio);
    if (ratio <= 1) setCrop({ x: (1 - ratio) / 2, y: 0, width: ratio, height: 1 });
    else setCrop({ x: 0, y: (1 - 1 / ratio) / 2, width: 1, height: 1 / ratio });
  }

  function startCropInteraction(event: React.PointerEvent<HTMLElement>, mode: CropInteraction['mode'], handle?: CropInteraction['handle']) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    interactionRef.current = { mode, handle, clientX: event.clientX, clientY: event.clientY, crop };
  }

  function updateCropInteraction(event: React.PointerEvent<HTMLElement>) {
    const interaction = interactionRef.current;
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!interaction || !bounds?.width || !bounds.height) return;
    const dx = (event.clientX - interaction.clientX) / bounds.width;
    const dy = (event.clientY - interaction.clientY) / bounds.height;
    const start = interaction.crop;
    if (interaction.mode === 'move') {
      setCrop(moveCrop(start, dx, dy));
      return;
    }

    const handle = interaction.handle ?? 'se';
    const west = handle.endsWith('w');
    const north = handle.startsWith('n');
    const widthFromX = west ? start.width - dx : start.width + dx;
    const heightFromY = north ? start.height - dy : start.height + dy;
    const widthFromY = heightFromY * normalizedFrameRatio;
    const requestedWidth = Math.abs(widthFromX - start.width) >= Math.abs(widthFromY - start.width) ? widthFromX : widthFromY;
    setCrop(resizeCropFromCorner(start, handle, requestedWidth));
  }

  return (
    <ModalDialog open onClose={onCancel} labelledBy="image-crop-title" className="imageCropDialog">
      <div className="rowBetween imageCropHeader">
        <div><p className="eyebrow">Image editor</p><h2 id="image-crop-title">{title}</h2></div>
        <button className="iconButton" type="button" onClick={onCancel} aria-label="Close image editor"><X size={18} /></button>
      </div>
      <div className="imageCropBody">
        <p className="hint imageCropHint" id="image-crop-help">Drag the frame to reposition it and drag a corner to resize. With a keyboard, focus the frame or a corner and use the arrow keys; hold Shift for larger steps.</p>
        <div className="imageCropPreview" role="group" aria-label="Image with adjustable crop frame">
          <div className="imageCropCanvas" ref={canvasRef}>
            <img src={source} alt="" onLoad={(event) => initializeCrop(event.currentTarget)} />
            <div
              className={roundPreview ? 'imageCropFrame round' : 'imageCropFrame'}
              style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}
              onPointerDown={(event) => startCropInteraction(event, 'move')}
              onPointerMove={updateCropInteraction}
              onPointerUp={() => { interactionRef.current = null; }}
              onPointerCancel={() => { interactionRef.current = null; }}
              onKeyDown={handleFrameKeyDown}
              role="group"
              tabIndex={0}
              aria-label="Crop frame position"
              aria-describedby="image-crop-help"
            >
              {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => (
                <span
                  className={`imageCropHandle ${handle}`}
                  key={handle}
                  role="slider"
                  tabIndex={0}
                  aria-label={`Resize crop from ${handle === 'nw' ? 'top left' : handle === 'ne' ? 'top right' : handle === 'sw' ? 'bottom left' : 'bottom right'}`}
                  aria-valuemin={Math.round(Math.min(0.12, Math.min(1, normalizedFrameRatio)) * 100)}
                  aria-valuemax={Math.round(Math.min(1, normalizedFrameRatio) * 100)}
                  aria-valuenow={Math.round(crop.width * 100)}
                  aria-valuetext={`${Math.round(crop.width * 100)} percent wide`}
                  aria-describedby="image-crop-help"
                  onPointerDown={(event) => { event.stopPropagation(); startCropInteraction(event, 'resize', handle); }}
                  onPointerMove={updateCropInteraction}
                  onPointerUp={() => { interactionRef.current = null; }}
                  onPointerCancel={() => { interactionRef.current = null; }}
                  onKeyDown={(event) => handleResizeKeyDown(event, handle)}
                />
              ))}
            </div>
          </div>
        </div>
        <fieldset className="imageCropFields">
          <legend>Precise crop position and size</legend>
          <label>
            <span>Left (%)</span>
            <input type="number" min="0" max={Math.round((1 - crop.width) * 100)} step="1" value={Math.round(crop.x * 100)} onChange={(event) => updateCropPercentage('x', event.target.valueAsNumber)} />
          </label>
          <label>
            <span>Top (%)</span>
            <input type="number" min="0" max={Math.round((1 - crop.height) * 100)} step="1" value={Math.round(crop.y * 100)} onChange={(event) => updateCropPercentage('y', event.target.valueAsNumber)} />
          </label>
          <label>
            <span>Width (%)</span>
            <input type="number" min={Math.round(Math.min(0.12, Math.min(1, normalizedFrameRatio)) * 100)} max={Math.round(Math.min(1, normalizedFrameRatio) * 100)} step="1" value={Math.round(crop.width * 100)} onChange={(event) => updateCropPercentage('width', event.target.valueAsNumber)} />
          </label>
          <div className="imageCropReadout">
            <span>Height</span>
            <output>{Math.round(crop.height * 100)}%</output>
          </div>
        </fieldset>
      </div>
      <div className="buttonRow imageCropActions">
        <button type="button" onClick={() => void onApply(crop)} disabled={busy}>{busy ? 'Applying…' : 'Apply crop'}</button>
        <button className="secondaryButton" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </ModalDialog>
  );
}
