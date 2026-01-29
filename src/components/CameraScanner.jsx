import React, { useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

const CameraScanner = ({ onScan }) => {
  const [hasPermission, setHasPermission] = useState(false);
  const [error, setError] = useState("");
  const scannerRef = useRef(null);

  useEffect(() => {
    const requestCameraAccess = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (stream) {
          setHasPermission(true);
          stream.getTracks().forEach((t) => t.stop());
        }
      } catch (err) {
        console.error("Camera access denied", err);
        setError("Unable to access the camera. Please allow permissions and use HTTPS.");
      }
    };
    requestCameraAccess();
  }, []);

  useEffect(() => {
    if (hasPermission && !scannerRef.current) {
      scannerRef.current = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );

      scannerRef.current.render(
        (decodedText) => onScan(decodedText),
        (err) => console.warn("Scan error:", err)
      );
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
      }
    };
  }, [hasPermission, onScan]);

  return (
    <div>
      {!hasPermission && (
        <p className="error-text">
          {error || "Waiting for camera permissions..."}
        </p>
      )}
      <div id="reader" style={{ width: "100%" }}></div>
    </div>
  );
};

export default CameraScanner;
