import React from "react";

export default function ImagenProducto({ prod }) {
  const url = prod?.imagenUrl || "";
  const sku = (prod?.sku || "").toUpperCase();

  // 1. Si el administrador subio una foto o puso un enlace web (http o data:image), muestra la foto real:
  if (url.startsWith("http") || url.startsWith("data:image")) {
    return (
      <img
        src={url}
        alt={prod.nombre}
        style={{ width: "100%", height: "100%", objectFit: "contain", padding: "10px" }}
      />
    );
  }

  // 2. Ilustraciones realistas para cada categoria/SKU de tu catálogo:
  if (sku.includes("SHK")) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <polygon points="38,22 78,15 72,76 42,76" fill="#9ca3af" stroke="#374151" strokeWidth="2" />
        <polygon points="30,66 90,66 80,142 40,142" fill="#e5e7eb" stroke="#1f2937" strokeWidth="2" />
      </svg>
    );
  }
  if (sku.includes("JIG")) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <polygon points="35,20 85,20 66,75 54,75" fill="#d1d5db" stroke="#374151" strokeWidth="2" />
        <rect x="50" y="73" width="20" height="6" rx="2" fill="#ca8a04" />
        <polygon points="54,79 66,79 80,135 40,135" fill="#9ca3af" stroke="#374151" strokeWidth="2" />
      </svg>
    );
  }
  if (sku.includes("COP")) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <path d="M25,35 Q60,82 95,35 Z" fill="#f8fafc" stroke="#64748b" strokeWidth="2" />
        <line x1="60" y1="58" x2="60" y2="128" stroke="#64748b" strokeWidth="3" />
        <ellipse cx="60" cy="130" rx="26" ry="6" fill="#f8fafc" stroke="#64748b" strokeWidth="2" />
      </svg>
    );
  }
  if (sku.includes("MIX") || sku.includes("ROC") || prod?.idCategoria === 2) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <rect x="30" y="35" width="60" height="95" rx="4" fill="#f1f5f9" stroke="#64748b" strokeWidth="2" />
        <line x1="30" y1="115" x2="90" y2="115" stroke="#94a3b8" strokeWidth="5" />
      </svg>
    );
  }
  if (sku.includes("CUC") || prod?.idCategoria === 1) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <line x1="25" y1="125" x2="90" y2="25" stroke="#4b5563" strokeWidth="4" />
        <ellipse cx="23" cy="128" rx="9" ry="13" fill="#e5e7eb" stroke="#374151" strokeWidth="2" />
      </svg>
    );
  }
  if (sku.includes("VAS") || prod?.idCategoria === 3) {
    return (
      <svg width="95" height="125" viewBox="0 0 120 150">
        <polygon points="28,45 68,45 62,125 34,125" fill="#b48a60" stroke="#785532" strokeWidth="2" />
        <polygon points="55,58 92,58 87,130 60,130" fill="#c69c72" stroke="#785532" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg width="95" height="125" viewBox="0 0 120 150">
      <rect x="53" y="15" width="14" height="25" fill="#450a0a" />
      <rect x="42" y="40" width="36" height="95" rx="6" fill="#991b1b" stroke="#450a0a" strokeWidth="2" />
      <rect x="46" y="68" width="28" height="36" fill="#fef2f2" />
    </svg>
  );
}