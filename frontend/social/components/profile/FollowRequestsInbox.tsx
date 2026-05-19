"use client";

import styles from "../../app/profile/profile.module.css";

type FollowRequestItem = {
  follow_id: string;
  follower: {
    id: number;
    first_name: string;
    last_name: string;
    avatar_path?: string | null;
    nickname?: string | null;
  };
  created_at: string;
  status: string;
};

type Props = {
  requests: FollowRequestItem[];
  loading: boolean;
  onAccept: (followId: string) => void;
  onDecline: (followId: string) => void;
};

function avatarFallback(request: FollowRequestItem["follower"]) {
  return (
    `${request.first_name?.[0] || ""}${request.last_name?.[0] || ""}`.toUpperCase() ||
    "U"
  );
}

function timeLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function FollowRequestsInbox({
  requests,
  loading,
  onAccept,
  onDecline,
}: Props) {
  if (loading) {
    return <div className={styles.emptyState}>Loading requests...</div>;
  }

  if (requests.length === 0) {
    return (
      <div className={styles.feedList}>
        <div className={styles.emptyState}>No pending follow requests.</div>
      </div>
    );
  }

  return (
    <div className={styles.feedList}>
      {requests.map((request) => (
        <div key={request.follow_id} className={styles.requestCard}>
          <div className={styles.requestUser}>
            <div className={styles.miniAvatar}>
              {request.follower.avatar_path ? (
                <img
                  src={`http://localhost:8080/${request.follower.avatar_path}`}
                  alt="avatar"
                  className={styles.miniAvatarImage}
                />
              ) : (
                avatarFallback(request.follower)
              )}
            </div>
            <div>
              <strong>
                {request.follower.first_name} {request.follower.last_name}
              </strong>
              <p>
                {request.follower.nickname
                  ? `@${request.follower.nickname}`
                  : `User #${request.follower.id}`}
              </p>
              <p>{timeLabel(request.created_at)}</p>
            </div>
          </div>

          <div className={styles.requestActions}>
            <button
              className={styles.primaryButton}
              onClick={() => onAccept(request.follow_id)}
            >
              Accept
            </button>
            <button
              className={styles.ghostButton}
              onClick={() => onDecline(request.follow_id)}
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}