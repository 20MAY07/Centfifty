import React, { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/library";

export default function App() {
  const videoRef = useRef(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [scannedCodes, setScannedCodes] = useState([]);
  const [manualCode, setManualCode] = useState("");
  const [torchOn, setTorchOn] = useState(false);
  const [lastScanTime, setLastScanTime] = useState(0);
  const [autoTorchEnabled, setAutoTorchEnabled] = useState(true);
  const [lastScannedValue, setLastScannedValue] = useState("");
  const brightnessIntervalRef = useRef(null);
  const audioContextRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cameraError, setCameraError] = useState("");
  const lastScanTimeRef = useRef(0);
  const lastScannedValueRef = useRef("");
  const scanTimeoutRef = useRef(null);

  // 🔹 Initialize scanner
  useEffect(() => {
    initScanner();
    return () => {
      stopScanner();
      if (brightnessIntervalRef.current) {
        clearInterval(brightnessIntervalRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.warn);
      }
      if (scanTimeoutRef.current) {
        clearTimeout(scanTimeoutRef.current);
      }
    };
  }, []);

  const initScanner = async () => {
    try {
      setIsLoading(true);
      setCameraError("");
      const videoInputDevices = await codeReader.current.listVideoInputDevices();
      
      if (videoInputDevices.length === 0) {
        setCameraError("❌ No camera devices found on this device");
        setIsLoading(false);
        return;
      }

      setDevices(videoInputDevices);

      const backCamera =
        videoInputDevices.find((d) => d.label.toLowerCase().includes("back")) ||
        videoInputDevices.find((d) => d.label.toLowerCase().includes("environment")) ||
        videoInputDevices[0];

      if (backCamera) {
        setSelectedDeviceId(backCamera.deviceId);
        // Start scanner with a delay to ensure UI is ready
        setTimeout(() => startScanner(backCamera.deviceId), 100);
      }
    } catch (err) {
      const errorMsg = err.name === "NotAllowedError"
        ? "❌ Camera permission denied. Check browser settings."
        : "❌ Failed to initialize camera. Refresh and try again.";
      setCameraError(errorMsg);
      console.error("Camera initialization error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const stopScanner = () => {
    setIsScanning(false);
    codeReader.current.reset();
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    if (brightnessIntervalRef.current) {
      clearInterval(brightnessIntervalRef.current);
      brightnessIntervalRef.current = null;
    }
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
    lastScannedValueRef.current = "";
    lastScanTimeRef.current = 0;
  };

  const startScanner = async (deviceId) => {
    stopScanner();
    try {
      setIsScanning(true);
      setCameraError("");
      lastScannedValueRef.current = ""; // Reset to avoid race condition
      lastScanTimeRef.current = 0;
      
      // 🎬 Optimize video constraints for better barcode detection
      const constraints = {
        video: {
          deviceId: { exact: deviceId },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: "environment",
        },
      };

      // Start decoder with proper video element and device
      const decodePromise = codeReader.current.decodeFromVideoDevice(
        deviceId,
        videoRef.current,
        (result, err) => {
          if (result) {
            const text = result.getText();
            if (text && isValidBarcode(text)) {
              const now = Date.now();
              
              // ✅ Allow re-scan if:
              // 1. Different barcode OR
              // 2. Same barcode but 4 seconds (4000ms) have passed
              if (text !== lastScannedValueRef.current || now - lastScanTimeRef.current > 1500) {
                handleDetected(text);
                lastScanTimeRef.current = now;
                lastScannedValueRef.current = text;
                setLastScanTime(now);
                setLastScannedValue(text);
                
                // 🔄 Clear timeout if exists
                if (scanTimeoutRef.current) {
                  clearTimeout(scanTimeoutRef.current);
                }
                
                // 🔄 Auto-clear last scanned value after 4 seconds to allow re-scanning
                scanTimeoutRef.current = setTimeout(() => {
                  lastScannedValueRef.current = "";
                  setLastScannedValue("");
                }, 4000);
              }
            }
          }
        }
      );

      // Wait a moment for video to start
      await new Promise(resolve => setTimeout(resolve, 500));

      // Apply video constraints after stream is started
      if (videoRef.current?.srcObject) {
        const tracks = videoRef.current.srcObject.getVideoTracks();
        if (tracks.length > 0) {
          try {
            await tracks[0].applyConstraints({
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            }).catch(console.warn);
          } catch (e) {
            console.warn("Could not apply constraints:", e);
          }
        }
      }

      // 🎯 Setup brightness monitoring for auto-torch
      detectBrightness();
    } catch (err) {
      setIsScanning(false);
      const errorMsg = err.name === "NotAllowedError" 
        ? "Camera permission denied. Please allow access in settings."
        : err.name === "NotFoundError"
        ? "No camera found. Check if device has camera."
        : `Camera error: ${err.message || "Failed to initialize"}`;
      
      setCameraError(errorMsg);
      console.error("Camera start error:", err);
      stopScanner();
    }
  };

  // ✅ Validate barcode format
  const isValidBarcode = (text) => {
    return text && text.trim().length > 0 && text.trim().length < 500;
  };

  const handleDetected = (text) => {
    if (!text) return;
    const trimmed = text.trim();
    const isDuplicate = scannedCodes.some((c) => c.value === trimmed && c.type === "camera");
    
    if (!isDuplicate) {
      playBeep();
      setScannedCodes((prev) => [
        ...prev,
        { id: Date.now(), value: trimmed, type: "camera", time: new Date().toLocaleTimeString() },
      ]);
    }
  };

  // 🔦 Torch control - FIXED
  const toggleTorch = async (forceState = null) => {
    try {
      const track = videoRef.current?.srcObject?.getVideoTracks?.()[0];
      if (!track) return;

      const capabilities = track.getCapabilities?.();
      if (!capabilities?.torch) {
        console.warn("Torch not supported on this device");
        return;
      }

      const newState = forceState !== null ? forceState : !torchOn;
      await track.applyConstraints({ advanced: [{ torch: newState }] });
      setTorchOn(newState);
    } catch (err) {
      console.warn("Torch toggle error:", err);
    }
  };

  const playBeep = () => {
    try {
      // ✅ Reuse single AudioContext to prevent memory leaks
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.value = 800;
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.1);
    } catch (err) {
      console.warn("Audio playback error:", err);
    }
  };

  const handleManualEntry = () => {
    if (manualCode.trim() && isValidBarcode(manualCode.trim())) {
      const trimmed = manualCode.trim();
      const isDuplicate = scannedCodes.some((c) => c.value === trimmed && c.type === "manual");
      
      if (!isDuplicate) {
        setScannedCodes((prev) => [
          ...prev,
          { id: Date.now(), value: trimmed, type: "manual", time: new Date().toLocaleTimeString() },
        ]);
      }
      setManualCode("");
      playBeep();
    }
  };

  // ✅ Delete individual barcode
  const deleteBarcode = (id) => {
    setScannedCodes((prev) => prev.filter((c) => c.id !== id));
  };

  // 🌒 Optimized brightness detection
  const detectBrightness = () => {
    if (brightnessIntervalRef.current) {
      clearInterval(brightnessIntervalRef.current);
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    brightnessIntervalRef.current = setInterval(() => {
      try {
        if (!videoRef.current || videoRef.current.readyState < 2 || !videoRef.current.srcObject) return;

        const w = videoRef.current.videoWidth;
        const h = videoRef.current.videoHeight;
        if (!w || !h) return;

        canvas.width = w / 10;
        canvas.height = h / 10;
        
        // ✅ Safe drawing to avoid CORS errors
        try {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        } catch (e) {
          // Canvas drawing might fail on some browsers, skip
          return;
        }

        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let brightness = 0;
        let pixelCount = 0;
        
        // ✅ More efficient brightness calculation (sample every 4th pixel)
        for (let i = 0; i < frame.data.length; i += 16) {
          brightness += frame.data[i] + frame.data[i + 1] + frame.data[i + 2];
          pixelCount++;
        }
        brightness /= (pixelCount * 3);

        // 🔥 Auto toggle flash if dark (with hysteresis)
        if (autoTorchEnabled) {
          if (brightness < 35 && !torchOn) {
            toggleTorch(true);
          } else if (brightness > 110 && torchOn) {
            toggleTorch(false);
          }
        }
      } catch (err) {
        console.warn("Brightness check error:", err);
      }
    }, 2000); // Check every 2 seconds (optimized)
  };
  // ✅ Remove old inefficient duplicate filter
  // Duplicates are now handled in handleDetected() and handleManualEntry()

  // 💾 CSV export with proper escaping
  const downloadCSV = (data) => {
    if (data.length === 0) return alert("No data to export!");

    const escapeCSV = (str) => {
      if (!str) return '""';
      str = String(str);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = ["Barcode", "Type", "Time"];
    const rows = data.map((d) => [
      escapeCSV(d.value),
      escapeCSV(d.type),
      escapeCSV(d.time),
    ]);
    
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [header, ...rows].map((r) => r.join(",")).join("\n");

    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `scanned_barcodes_${new Date()
      .toISOString()
      .slice(0, 19)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

    return (
    <div style={{ textAlign: "center", padding: "20px" }}>
      <h2>⚡ 𝘊𝘦𝘯𝘵𝘧𝘪𝘧𝘵𝘺 𝘭𝘢𝘣𝘴</h2>

      {cameraError && (
        <div
          style={{
            background: "#ffe0e0",
            padding: "10px",
            borderRadius: "10px",
            marginBottom: "10px",
            color: "#c00",
            fontWeight: "bold",
          }}
        >
          ⚠️ {cameraError}
        </div>
      )}

      <div
        style={{
          background: "#eef2f7",
          padding: "10px",
          borderRadius: "10px",
          marginBottom: "10px",
        }}
      >
        <strong>📷 Camera:</strong>{" "}
        {isLoading ? "Loading..." : devices.find((d) => d.deviceId === selectedDeviceId)?.label ||
          "Loading..."}{" "}
        | <strong>💡 Torch:</strong> {torchOn ? "On" : "Off"} |{" "}
        <strong>🧮 Total Scans:</strong> {scannedCodes.length} |{" "}
        <strong>🔴 Status:</strong> {isScanning ? "🟢 Scanning..." : "⚫ Standby"}
      </div>

      <div>
        <select
          value={selectedDeviceId}
          onChange={(e) => {
            setSelectedDeviceId(e.target.value);
            startScanner(e.target.value);
          }}
          disabled={isLoading || isScanning}
          style={{ padding: "8px", marginBottom: "10px", cursor: isLoading ? "not-allowed" : "pointer" }}
        >
          {devices.length === 0 ? (
            <option>No cameras found</option>
          ) : (
            devices.map((device, i) => (
              <option key={i} value={device.deviceId}>
                {device.label || `Camera ${i + 1}`}
              </option>
            ))
          )}
        </select>
      </div>

      {isLoading ? (
        <div style={{ padding: "40px", fontSize: "18px", color: "#666" }}>
          ⏳ Initializing camera...
        </div>
      ) : (
        <video
          ref={videoRef}
          style={{
            width: "90%",
            maxWidth: "500px",
            border: "3px solid black",
            borderRadius: "10px",
            backgroundColor: "#000",
          }}
          muted
          autoPlay
          playsInline
          defaultMuted
          disablePictureInPicture
          onPlay={() => console.log("Video started playing")}
          onError={(e) => {
            console.error("Video error:", e);
            setCameraError("Video playback error - try refreshing");
          }}
        />
      )}

      <div style={{ marginTop: "10px" }}>
        <button
          onClick={() => toggleTorch()}
          disabled={isLoading}
          style={{ padding: "8px 15px", cursor: isLoading ? "not-allowed" : "pointer" }}
        >
          {torchOn ? "Turn Off Torch 🔦" : "Turn On Torch 💡"}
        </button>
        <button
          onClick={() => {
            setScannedCodes([]);
            setLastScannedValue("");
          }}
          style={{ marginLeft: "10px", padding: "8px 15px", background: "#ffcccc" }}
        >
          🧹 Clear All
        </button>
        <button
          onClick={() => downloadCSV(scannedCodes)}
          disabled={scannedCodes.length === 0}
          style={{ marginLeft: "10px", padding: "8px 15px", background: "#ccffcc", cursor: scannedCodes.length === 0 ? "not-allowed" : "pointer" }}
        >
          💾 Download CSV
        </button>
      </div>

      <div style={{ marginTop: "20px" }}>
        <input
          type="text"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && handleManualEntry()}
          placeholder="Enter barcode manually (press Enter)"
          style={{ padding: "8px", width: "60%" }}
        />
        <button onClick={handleManualEntry} style={{ marginLeft: "8px", padding: "8px 15px" }}>
          Add Code
        </button>
      </div>

      <h3 style={{ marginTop: "20px" }}>📦 Scanned Codes</h3>
      
      {scannedCodes.length > 0 && (
        <input
          type="text"
          placeholder="🔍 Search barcodes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ padding: "8px", width: "60%", marginBottom: "10px" }}
        />
      )}

      <ul
        style={{
          textAlign: "left",
          display: "inline-block",
          maxHeight: "300px",
          overflowY: "auto",
          width: "80%",
          background: "#f9f9f9",
          borderRadius: "10px",
          padding: "10px",
          listStyle: "none",
        }}
      >
        {scannedCodes
          .filter((code) => code.value.includes(searchQuery))
          .map((code) => (
            <li
              key={code.id}
              style={{
                background: code.type === "manual" ? "#d6eaf8" : "#d5f5e3",
                margin: "5px 0",
                padding: "8px 10px",
                borderRadius: "8px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong>{code.value}</strong> —{" "}
                {code.type === "manual" ? "✋ Manual" : "📷 Camera"} at {code.time}
              </div>
              <button
                onClick={() => deleteBarcode(code.id)}
                style={{
                  padding: "4px 8px",
                  background: "#ff6b6b",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                ✕ Delete
              </button>
            </li>
          ))}
        {scannedCodes.length === 0 && (
          <li style={{ padding: "20px", textAlign: "center", color: "#999" }}>
            No barcodes scanned yet...
          </li>
        )}
      </ul>
    </div>
  );

}
