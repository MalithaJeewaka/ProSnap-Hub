"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WhatsAppShareButtonProps {
  phone?: string | null;
  message: string;
  label?: string;
  size?: "default" | "sm" | "icon";
  variant?: "default" | "outline" | "secondary" | "ghost";
}

export function WhatsAppShareButton({
  phone,
  message,
  label = "WhatsApp",
  size = "sm",
  variant = "secondary",
}: WhatsAppShareButtonProps) {
  const digits = phone ? phone.replace(/[^\d]/g, "") : "";
  const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  const href = `${base}?text=${encodeURIComponent(message)}`;

  return (
    <a href={href} target="_blank" rel="noreferrer">
      <Button
        type="button"
        variant={variant}
        size={size}
        className="text-green-600"
        title="Share via WhatsApp"
        aria-label={label}
      >
        <MessageCircle className={size === "icon" ? "h-4 w-4" : "mr-1.5 h-4 w-4"} />
        {size !== "icon" && label}
      </Button>
    </a>
  );
}
