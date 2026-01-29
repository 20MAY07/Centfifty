import React from "react";

const ScanResult = ({ lastScan, scanLog }) => (
  <div>
    <h3>Last Scan</h3>
    <p className="last-scan">{lastScan || "No scans yet"}</p>

    <h3>Recent Log</h3>
    <ul>
      {scanLog.length === 0 ? (
        <li>No scans yet.</li>
      ) : (
        scanLog.map((code, idx) => <li key={idx}>{code}</li>)
      )}
    </ul>
  </div>
);

export default ScanResult;
