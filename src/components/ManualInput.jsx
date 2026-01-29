import React, { useState } from "react";

const ManualInput = ({ onManualSubmit }) => {
  const [input, setInput] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim()) {
      onManualSubmit(input.trim());
      setInput("");
    }
  };

  return (
    <div>
      <h3>Manual Input</h3>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Type barcode manually"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          style={{
            padding: "8px",
            borderRadius: "8px",
            border: "1px solid #ccc",
          }}
        />
        <button type="submit" style={{ marginLeft: "10px" }}>
          Submit
        </button>
      </form>
    </div>
  );
};

export default ManualInput;
