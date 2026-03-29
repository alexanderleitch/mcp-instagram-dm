export interface InstaUser {
  pk: string;
  username: string;
  full_name: string;
  profile_pic_url: string;
  is_verified?: boolean;
  is_private?: boolean;
}

export interface InstaMessageItem {
  item_id: string;
  user_id: string;
  timestamp: number;
  item_type: string;
  text?: string;
  media?: { image_versions2?: { candidates: { url: string }[] } };
  link?: { text: string; link_url: string };
  reel_share?: { text?: string; media?: { caption?: { text: string } } };
  voice_media?: { media: { audio: { audio_src: string } } };
  clip?: { clip: { caption?: { text: string } } };
  animated_media?: { images?: { fixed_height?: { url: string } } };
  media_share?: { caption?: { text: string }; image_versions2?: { candidates: { url: string }[] } };
  story_share?: { title?: string; message?: string };
  action_log?: { description: string };
  reactions?: { emojis?: { emoji: string; sender_id: string }[] };
  is_sent_by_viewer?: boolean;
  reply_to_message?: { text?: string; item_id: string };
}

export interface InstaThread {
  thread_id: string;
  thread_title: string;
  users: InstaUser[];
  items: InstaMessageItem[];
  last_activity_at: number;
  read_state: number;
  has_older: boolean;
  oldest_cursor?: string;
  newest_cursor?: string;
  is_group: boolean;
  pending: boolean;
  archived: boolean;
  muted: boolean;
  named: boolean;
  thread_type?: string;
  inviter?: InstaUser;
}

export interface InstaViewer {
  pk: string;
  username: string;
  full_name: string;
  profile_pic_url: string;
  is_verified: boolean;
}

export interface InstaInboxResponse {
  viewer: InstaViewer;
  inbox: {
    threads: InstaThread[];
    has_older: boolean;
    oldest_cursor?: string;
  };
  pending_requests_total: number;
  seq_id: number;
}

export interface InstaThreadResponse {
  thread: InstaThread;
}

export interface InstaUserInfoResponse {
  user: InstaUser & {
    biography?: string;
    follower_count?: number;
    following_count?: number;
    media_count?: number;
    external_url?: string;
  };
}

export interface InstaActionResponse {
  status: string;
  payload?: {
    thread_id?: string;
    client_context?: string;
  };
  thread_id?: string;
}

export interface InstaRankedRecipient {
  user?: InstaUser;
  thread?: InstaThread;
}

export interface InstaSearchUsersResponse {
  ranked_recipients: InstaRankedRecipient[];
  expires: number;
  filtered: boolean;
  request_id: string;
  rank_token: string;
}
