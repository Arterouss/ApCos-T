import React from "react";
import MediaCard from "./ui/MediaCard";

/**
 * Wrapper kompatibilitas GlassCard -> MediaCard modern.
 * Mendukung variant="video" | "manga" | "photo" (default "manga" kecuali disetel).
 */
const GlassCard = ({
  to,
  title,
  thumb,
  category,
  subtitle,
  favItem,
  variant = "manga",
  duration,
  proxyReferer = "https://jav.guru/",
}) => {
  return (
    <MediaCard
      variant={variant}
      to={to}
      title={title}
      image={thumb}
      badge={category}
      subtitle={subtitle}
      duration={duration}
      favItem={favItem}
      proxyReferer={proxyReferer}
    />
  );
};

export default GlassCard;
