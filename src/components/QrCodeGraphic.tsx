import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeGraphicProps {
  value: string;
  size?: number;
  label?: string;
}

export const QrCodeGraphic: React.FC<QrCodeGraphicProps> = ({
  value,
  size = 112,
  label,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    void QRCode.toDataURL(value, {
      margin: 1,
      width: size,
      color: {
        dark: '#1f261e',
        light: '#faf8f5',
      },
    }).then((url) => {
      if (!cancelled) {
        setDataUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div
        className="overflow-hidden rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1.5"
        style={{ width: size + 12, height: size + 12 }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={label ?? `Codice QR per ${value}`}
            width={size}
            height={size}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-full w-full bg-[#f3efe8]" />
        )}
      </div>
      {label && <span className="font-mono text-[11px] text-[#596157]">{label}</span>}
    </div>
  );
};
