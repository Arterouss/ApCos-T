import React from "react";
import MediaCard from "../ui/MediaCard";

export default function Rule34VideoCard({ video, onClick }) {
  if (!video) return null;

  return (
    <MediaCard
      variant="video"
      onClick={() => onClick(video)}
      image={video.image_url || video.thumbnail_url}
      title={video.title}
      badge="R34 Video"
      duration={video.duration}
      metaLeft="Rule34 Tube"
      favItem={{
        id: `r34video-${video.slug}`,
        link: `/rule34?video=${video.slug}`,
        title: video.title,
        cover_url: video.image_url || video.thumbnail_url || null,
        type: "R34 Video",
        source: "Rule34",
      }}
    />
  );
}
