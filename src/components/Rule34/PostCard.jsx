import React from "react";
import MediaCard from "../ui/MediaCard";

export default function PostCard({ post, onClick }) {
  const isVideo = post.tags?.includes("video");
  const topTags = post.tags
    ? post.tags
        .split(" ")
        .filter(Boolean)
        .slice(0, 3)
        .join(" • ")
    : "";

  return (
    <MediaCard
      variant="photo"
      masonry={true}
      isVideoBadge={isVideo}
      onClick={() => onClick(post)}
      image={post.preview_url || post.sample_url}
      title={topTags || `Artwork #${post.id}`}
      badge={isVideo ? "Video" : "Artwork"}
      score={post.score ? String(post.score) : undefined}
      metaLeft={`#${post.id}`}
      metaRight="Rule34"
      favItem={{
        id: `rule34-${post.id}`,
        link: `/rule34?id=${post.id}`,
        title: `Rule34 #${post.id}`,
        cover_url: post.sample_url || post.preview_url || post.file_url,
        type: isVideo ? "R34 Video" : "R34 Image",
        source: "Rule34",
      }}
    />
  );
}
