import React from "react";

const KeyboardScanner = ({ onScan }) => {
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && e.target.value.trim()) {
      onScan(e.target.value.trim());
      e.target.value = "";
    }
  };

  return (
    <div>
      <h3>Capture Input</h3>
      <input
        type="text"
        placeholder="Focus here and scan barcode"
        onKeyDown={handleKeyPress}
        style={{
          width: "100%",
          padding: "8px",
          borderRadius: "8px",
          border: "1px solid #ccc",
        }}
      />
      <p>Ensure your scanner sends Enter after each barcode.</p>
    </div>
  );
};

export default KeyboardScanner;
