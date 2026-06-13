import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import React, { startTransition, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { communityTopicLabel, feedTabLabel } from "../lib/communityTopics";
import { ImeSafeTextInput, type ImeSafeTextInputHandle } from "../components/ImeSafeTextInput";

/** Match CustomBottomTabBar floating height + home indicator. */
const TAB_BAR_CLEARANCE = 92;

type FeedTab =
  | "Đề xuất"
  | "Tin tức"
  | "Hỏi đáp"
  | "Chia sẻ"
  | "Mẹo vặt"
  | "Dịch vụ"
  | "Đang hot";

type PostTopic = "Tin tức" | "Hỏi đáp" | "Chia sẻ" | "Mẹo vặt" | "Dịch vụ";

type CommentItem = {
  id: string;
  author: string;
  text: string;
  time: string;
};

type CommunityPost = {
  id: string;
  author: {
    name: string;
    verified?: boolean;
    isOfficial?: boolean;
    avatarColor: string;
    avatarIcon?: keyof typeof Ionicons.glyphMap;
  };
  createdAt: string;
  title?: string;
  content: string;
  topic: PostTopic;
  liked: boolean;
  saved: boolean;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  pinned?: boolean;
  images?: string[];
  comments: CommentItem[];
};

const TABS: FeedTab[] = [
  "Đề xuất",
  "Tin tức",
  "Hỏi đáp",
  "Chia sẻ",
  "Mẹo vặt",
  "Dịch vụ",
  "Đang hot",
];

const TOPIC_OPTIONS: PostTopic[] = ["Chia sẻ", "Hỏi đáp", "Mẹo vặt", "Dịch vụ", "Tin tức"];

const NOTIFICATIONS = [
  {
    id: "n1",
    icon: "heart" as const,
    color: "#4F46E5",
    title: "Bài viết của bạn vừa có thêm 12 lượt thích",
    time: "5 phút trước",
  },
  {
    id: "n2",
    icon: "chatbubble-ellipses" as const,
    color: "#10B981",
    title: "Mai Anh đã bình luận bài viết của bạn",
    time: "17 phút trước",
  },
  {
    id: "n3",
    icon: "megaphone-outline" as const,
    color: "#3B82F6",
    title: "CastNow vừa đăng một bài viết mới trong cộng đồng",
    time: "1 giờ trước",
  },
  {
    id: "n4",
    icon: "sparkles" as const,
    color: "#8B5CF6",
    title: "Chủ đề bạn quan tâm đang có nội dung mới",
    time: "Hôm nay",
  },
];

const INITIAL_POSTS: CommunityPost[] = [
  {
    id: "p1",
    author: {
      name: "CastNow",
      verified: true,
      isOfficial: true,
      avatarColor: "#4F46E5",
      avatarIcon: "sparkles",
    },
    createdAt: "2 giờ trước",
    title: "CHIA SẺ KHOẢNH KHẮC TRÊN SET — CÙNG CASTNOW",
    content:
      "Khoe portfolio, behind-the-scenes hay cảm xúc sau buổi casting: CastNow muốn nghe câu chuyện của bạn. Bài hay, chân thật sẽ được ghim và gợi ý lên đầu feed cộng đồng.",
    topic: "Chia sẻ",
    liked: false,
    saved: false,
    likeCount: 245,
    commentCount: 38,
    shareCount: 17,
    pinned: true,
    images: [
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1509631179647-017733169913?q=80&w=1200&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1200&auto=format&fit=crop",
    ],
    comments: [
      {
        id: "c11",
        author: "Lan Hương",
        text: "Hay quá, đọc xong muốn up luôn mấy tấm hậu trường hôm chụp lookbook.",
        time: "1 giờ trước",
      },
      {
        id: "c12",
        author: "Hoàng An",
        text: "Cho mình hỏi có cần gắn hashtag gì khi đăng không, hay cứ viết tự nhiên?",
        time: "53 phút trước",
      },
    ],
  },
  {
    id: "p2",
    author: {
      name: "Minh Thư",
      verified: false,
      isOfficial: false,
      avatarColor: "#FB923C",
      avatarIcon: "person",
    },
    createdAt: "3 giờ trước",
    content:
      "Lần đầu chụp studio mình cứ cứng người, mắt không biết nhìn đâu cho tự nhiên. Mọi người hay làm quen trước ống kính kiểu gì — tập gương hay có tip tạo dáng tay với line mắt nào không?",
    topic: "Hỏi đáp",
    liked: true,
    saved: false,
    likeCount: 89,
    commentCount: 5,
    shareCount: 5,
    images: [],
    comments: [
      {
        id: "c21",
        author: "Ngọc Hà",
        text: "Mình hay đứng trước gương 5 phút, chỉ cần nhớ mắt nhìn *qua* lens chứ đừng dí vào chỗ photographer đang đứng, đỡ bị lác lắm.",
        time: "2 giờ trước",
      },
      {
        id: "c22",
        author: "Quỳnh Như",
        text: "Tay mình hay bị siết — bạn tưởng tượng đang cầm quả cam nhỏ thôi, ngón hơi cong, photographer bảo vậy xong đỡ đơ hẳn.",
        time: "1 giờ trước",
      },
      {
        id: "c23",
        author: "Đức Thịnh",
        text: "Shot đầu ai cũng gỗ mà, xin nhạc nhẹ hoặc chat vài câu với team là người nới ra nhanh thôi.",
        time: "56 phút trước",
      },
      {
        id: "c24",
        author: "Mai Linh",
        text: "Concept beauty với lookbook khác nhau nha — beauty hay góc má hơi cao cho sáng mặt, lookbook thoải mái hơn.",
        time: "41 phút trước",
      },
      {
        id: "c25",
        author: "Khoa",
        text: "Nếu brief là catalogue thì nhìn lens hơi xiên xuống 1/3 dưới thường ổn, còn editorial thì cứ follow moodboard là được.",
        time: "28 phút trước",
      },
    ],
  },
  {
    id: "p3",
    author: {
      name: "Khánh Vy",
      verified: false,
      isOfficial: false,
      avatarColor: "#60A5FA",
      avatarIcon: "camera",
    },
    createdAt: "5 giờ trước",
    title: "Chụp ngoài trời nắng gắt: làm sao mắt không bị 'lác' ảnh?",
    content:
      "Hôm qua set giữa trưa, reflector chiếu ngược lên mặt mình cứ bị chói. Có bạn nào hay chụp golden hour hoặc có trick che nắng cho mẫu không? Chia sẻ với mình với.",
    topic: "Mẹo vặt",
    liked: false,
    saved: true,
    likeCount: 124,
    commentCount: 2,
    shareCount: 22,
    images: [
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=1200&auto=format&fit=crop",
    ],
    comments: [
      {
        id: "c31",
        author: "Thảo Linh",
        text: "Trưa mình tránh backlight thẳng, kéo mẫu vào bóng cây hoặc dùng diffuser nhỏ che trán — đỡ chói mắt hơn nhiều.",
        time: "4 giờ trước",
      },
      {
        id: "c32",
        author: "Bảo Nam",
        text: "Golden hour gần sunset vẫn êm nhất, còn trưa thì nhắm mắt một nhịp rồi mở khi họ đếm 3 thường ổn hơn là nhìn liên tục.",
        time: "3 giờ trước",
      },
    ],
  },
  {
    id: "p4",
    author: {
      name: "CastNow",
      verified: true,
      isOfficial: true,
      avatarColor: "#4F46E5",
      avatarIcon: "newspaper",
    },
    createdAt: "Hôm nay",
    title: "Tuần này cộng đồng hay hỏi gì trên CastNow?",
    content:
      "Nhiều thread về casting online, chụp lookbook studio và brief quảng cáo ngắn. Bạn đang quan tâm chủ đề nào nhất — mình gợi ý thêm bài đọc trong tuần tới.",
    topic: "Dịch vụ",
    liked: false,
    saved: false,
    likeCount: 67,
    commentCount: 1,
    shareCount: 6,
    images: [],
    comments: [
      {
        id: "c41",
        author: "Trâm Anh",
        text: "Mình hay theo mấy bài về casting ảnh, kiểu cần gì trong portfolio.",
        time: "6 giờ trước",
      },
    ],
  },
];

function getTabFromTopic(topic: PostTopic): FeedTab {
  if (topic === "Tin tức") return "Tin tức";
  if (topic === "Hỏi đáp") return "Hỏi đáp";
  if (topic === "Chia sẻ") return "Chia sẻ";
  if (topic === "Mẹo vặt") return "Mẹo vặt";
  return "Dịch vụ";
}

function isPostTopic(value: string): value is PostTopic {
  return TOPIC_OPTIONS.includes(value as PostTopic);
}

type SortMode = "newest" | "most_liked" | "most_shared";

const INITIAL_ORDER_IDS = INITIAL_POSTS.map((p) => p.id);

function engagementScore(p: CommunityPost): number {
  return p.likeCount + p.commentCount + p.shareCount;
}

function sortFeedPosts(list: CommunityPost[], mode: SortMode): CommunityPost[] {
  const arr = [...list];

  if (mode === "most_liked") {
    return arr.sort((a, b) => b.likeCount - a.likeCount);
  }

  if (mode === "most_shared") {
    return arr.sort((a, b) => b.shareCount - a.shareCount);
  }

  return arr.sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;

    const aNum = /^\d+$/.test(a.id);
    const bNum = /^\d+$/.test(b.id);
    if (aNum && bNum) return parseInt(b.id, 10) - parseInt(a.id, 10);
    if (aNum && !bNum) return -1;
    if (!aNum && bNum) return 1;

    const ia = INITIAL_ORDER_IDS.indexOf(a.id);
    const ib = INITIAL_ORDER_IDS.indexOf(b.id);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return 0;
  });
}

/** Bài vừa đăng (id timestamp) luôn nổi đầu danh sách theo chủ đề. */
function prependUserPosts(list: CommunityPost[]): CommunityPost[] {
  const userPosts = list.filter((p) => /^\d+$/.test(p.id));
  const rest = list.filter((p) => !/^\d+$/.test(p.id));
  return [...userPosts.sort((a, b) => parseInt(b.id, 10) - parseInt(a.id, 10)), ...rest];
}

/** Bài người dùng đăng trên máy (id = timestamp). */
const COMMUNITY_USER_POSTS_STORAGE_KEY = "castnow_community_user_posts_v1";

function isUserAuthoredCommunityPostId(id: string): boolean {
  return /^\d+$/.test(id);
}

function mergeInitialWithUserPosts(
  initial: CommunityPost[],
  userPosts: CommunityPost[],
): CommunityPost[] {
  const user = userPosts.filter((p) => isUserAuthoredCommunityPostId(p.id));
  const userIds = new Set(user.map((p) => p.id));
  const rest = initial.filter((p) => !userIds.has(p.id));
  return prependUserPosts([
    ...user.sort((a, b) => parseInt(b.id, 10) - parseInt(a.id, 10)),
    ...rest,
  ]);
}

export type CommunityFeedScreenProps = {
  /** Chủ đề đã chọn ở onboarding; lọc tab "Đề xuất" khi có ít nhất một chủ đề khớp feed. */
  onboardingTopicPreferences?: string[];
};

export default function CommunityFeedScreen({ onboardingTopicPreferences = [] }: CommunityFeedScreenProps) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<FeedTab>("Đề xuất");
  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_POSTS);

  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSortSheet, setShowSortSheet] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);

  const [postComposerSession, setPostComposerSession] = useState(0);
  const newPostInputRef = useRef<ImeSafeTextInputHandle>(null);
  const newPostLiveRef = useRef("");
  const [newPostUiGen, bumpNewPostUi] = useReducer((x: number) => x + 1, 0);

  const [newPostTopic, setNewPostTopic] = useState<PostTopic>("Chia sẻ");

  const [searchText, setSearchText] = useState("");
  const searchInputRef = useRef<ImeSafeTextInputHandle>(null);

  const [commentComposerSession, setCommentComposerSession] = useState(0);
  const commentInputRef = useRef<ImeSafeTextInputHandle>(null);
  const commentLiveRef = useRef("");
  const [commentUiGen, bumpCommentUi] = useReducer((x: number) => x + 1, 0);

  const [searchSheetSession, setSearchSheetSession] = useState(0);

  const skipPersistUserPostsRef = useRef(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(COMMUNITY_USER_POSTS_STORAGE_KEY);
        if (cancelled) return;
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPosts(mergeInitialWithUserPosts(INITIAL_POSTS, parsed as CommunityPost[]));
        }
      } catch {
        /* ignore corrupt storage */
      } finally {
        if (!cancelled) {
          skipPersistUserPostsRef.current = false;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (skipPersistUserPostsRef.current) return;
    const userPosts = posts.filter((p) => isUserAuthoredCommunityPostId(p.id));
    void AsyncStorage.setItem(COMMUNITY_USER_POSTS_STORAGE_KEY, JSON.stringify(userPosts)).catch(
      () => {},
    );
  }, [posts]);

  const feedFooterPad = TAB_BAR_CLEARANCE + Math.max(insets.bottom, 8) + 8;

  const selectedPost = useMemo(
    () => posts.find((item) => item.id === selectedPostId) ?? null,
    [posts, selectedPostId]
  );

  const topicPreferenceSet = useMemo(() => {
    const matched = onboardingTopicPreferences.filter(isPostTopic);
    return new Set<PostTopic>(matched);
  }, [onboardingTopicPreferences]);

  const filteredPosts = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    let base = posts;

    if (activeTab === "Đề xuất") {
      base = posts;
      if (topicPreferenceSet.size > 0) {
        const narrowed = base.filter(
          (post) => topicPreferenceSet.has(post.topic) || post.author.name === "Bạn",
        );
        // Tránh feed trống khi chủ đề onboarding không khớp bài mẫu nào (sau reload mất bài "Bạn").
        base = narrowed.length > 0 ? narrowed : posts;
      }
    } else if (activeTab === "Đang hot") {
      base = [...posts];
    } else {
      base = posts.filter((post) => getTabFromTopic(post.topic) === activeTab);
    }

    let filtered = base;
    if (keyword) {
      filtered = base.filter((post) => {
        return (
          post.author.name.toLowerCase().includes(keyword) ||
          post.content.toLowerCase().includes(keyword) ||
          post.topic.toLowerCase().includes(keyword) ||
          (post.title ?? "").toLowerCase().includes(keyword)
        );
      });
    }

    if (activeTab === "Đang hot" && sortMode === "newest") {
      return prependUserPosts([...filtered].sort((a, b) => engagementScore(b) - engagementScore(a)));
    }

    return prependUserPosts(sortFeedPosts(filtered, sortMode));
  }, [posts, activeTab, searchText, topicPreferenceSet, sortMode]);

  const newPostHasContent = useMemo(() => newPostLiveRef.current.trim().length > 0, [newPostUiGen]);

  const commentHasContent = useMemo(
    () => commentLiveRef.current.trim().length > 0,
    [commentUiGen, commentComposerSession],
  );

  const handleToggleLike = (postId: string) => {
    setPosts((current) =>
      current.map((post) => {
        if (post.id !== postId) return post;

        const nextLiked = !post.liked;
        return {
          ...post,
          liked: nextLiked,
          likeCount: nextLiked ? post.likeCount + 1 : Math.max(0, post.likeCount - 1),
        };
      })
    );
  };

  const handleToggleSave = (postId: string) => {
    setPosts((current) =>
      current.map((post) => (post.id === postId ? { ...post, saved: !post.saved } : post))
    );
  };

  const handleOpenComments = (postId: string) => {
    setSelectedPostId(postId);
    commentLiveRef.current = "";
    setCommentComposerSession((s) => s + 1);
    setShowComments(true);
  };

  const handleAddComment = () => {
    const trimmed = commentLiveRef.current.trim();
    if (!selectedPostId || !trimmed) return;

    setPosts((current) =>
      current.map((post) => {
        if (post.id !== selectedPostId) return post;

        const newComment: CommentItem = {
          id: `${Date.now()}`,
          author: "Bạn",
          text: trimmed,
          time: "Vừa xong",
        };

        return {
          ...post,
          comments: [newComment, ...post.comments],
          commentCount: post.commentCount + 1,
        };
      })
    );

    commentLiveRef.current = "";
    commentInputRef.current?.setNativeValue("");
    startTransition(() => bumpCommentUi());
  };

  const handleCreatePost = () => {
    const body = newPostLiveRef.current.trim();
    if (!body) return;

    const newPost: CommunityPost = {
      id: `${Date.now()}`,
      author: {
        name: "Bạn",
        verified: false,
        isOfficial: false,
        avatarColor: "#22C55E",
        avatarIcon: "person",
      },
      createdAt: "Vừa xong",
      content: body,
      topic: newPostTopic,
      liked: false,
      saved: false,
      likeCount: 0,
      commentCount: 0,
      shareCount: 0,
      images: [],
      comments: [],
    };

    setPosts((current) => [newPost, ...current]);
    newPostLiveRef.current = "";
    newPostInputRef.current?.setNativeValue("");
    startTransition(() => bumpNewPostUi());
    setPostComposerSession((s) => s + 1);
    const topicTab = getTabFromTopic(newPostTopic);
    setNewPostTopic("Chia sẻ");
    setShowCreatePost(false);
    setActiveTab(topicTab);
    setSortMode("newest");
  };

  const renderAvatar = (
    color: string,
    icon: keyof typeof Ionicons.glyphMap = "person",
    size = 46
  ) => {
    return (
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
        ]}
      >
        <Ionicons name={icon} size={size * 0.48} color="#FFFFFF" />
      </View>
    );
  };

  const renderPostImages = (images?: string[]) => {
    if (!images || images.length === 0) return null;

    if (images.length === 1) {
      return <Image source={{ uri: images[0] }} style={styles.singleImage} />;
    }

    if (images.length === 2) {
      return (
        <View style={styles.doubleImageRow}>
          {images.map((img) => (
            <Image key={img} source={{ uri: img }} style={styles.doubleImage} />
          ))}
        </View>
      );
    }

    return (
      <View style={styles.gridWrap}>
        <Image source={{ uri: images[0] }} style={styles.gridMainImage} />
        <View style={styles.gridSide}>
          <Image source={{ uri: images[1] }} style={styles.gridSmallImage} />
          <Image source={{ uri: images[2] }} style={styles.gridSmallImage} />
        </View>
      </View>
    );
  };

  const renderPostCard = ({ item }: { item: CommunityPost }) => {
    return (
      <View style={styles.postCard}>
        <View style={styles.postHeader}>
          <View style={styles.postHeaderLeft}>
            {renderAvatar(
              item.author.avatarColor,
              item.author.avatarIcon ?? "person-circle-outline",
              48
            )}

            <View style={styles.postMeta}>
              <View style={styles.authorRow}>
                <Text style={styles.authorName}>{item.author.name}</Text>

                {item.author.verified ? (
                  <View style={styles.verifiedBadge}>
                    <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                  </View>
                ) : null}
              </View>

              <Text style={styles.postTime}>{item.createdAt}</Text>
            </View>
          </View>

          <View style={styles.postHeaderRight}>
            <TouchableOpacity style={styles.iconBtnSmall}>
              <Ionicons name="ellipsis-horizontal" size={20} color="#4B5563" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtnSmall}
              onPress={() => handleToggleSave(item.id)}
            >
              <Ionicons
                name={item.saved ? "bookmark" : "bookmark-outline"}
                size={20}
                color={item.saved ? "#4F46E5" : "#9CA3AF"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {item.title ? <Text style={styles.postTitle}>{item.title}</Text> : null}

        <Text numberOfLines={4} style={styles.postContent}>
          {item.content}
        </Text>

        <TouchableOpacity>
          <Text style={styles.expandText}>Xem thêm</Text>
        </TouchableOpacity>

        {renderPostImages(item.images)}

        <View style={styles.postTagRow}>
          <View style={styles.topicPill}>
            <View style={styles.topicPillIcon} />
            <Text style={styles.topicPillText}>{item.topic}</Text>
          </View>

          {item.pinned ? (
            <View style={styles.pinnedWrap}>
              <Ionicons name="pin" size={13} color="#9CA3AF" />
              <Text style={styles.pinnedText}>Ghim</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <Text style={styles.statsText}>{item.likeCount} lượt thích</Text>
          <Text style={styles.statsText}>
            {item.commentCount} bình luận · {item.shareCount} chia sẻ
          </Text>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, item.liked && styles.actionBtnActive]}
            onPress={() => handleToggleLike(item.id)}
          >
            <Ionicons
              name={item.liked ? "heart" : "heart-outline"}
              size={22}
              color={item.liked ? "#4F46E5" : "#3F3F46"}
            />
            <Text style={[styles.actionText, item.liked && styles.actionTextActive]}>Thích</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => handleOpenComments(item.id)}
          >
            <Ionicons name="chatbubble-outline" size={22} color="#3F3F46" />
            <Text style={styles.actionText}>Bình luận</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="share-social-outline" size={22} color="#3F3F46" />
            <Text style={styles.actionText}>Chia sẻ</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Cộng đồng</Text>

          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerIcon} onPress={() => {
              setSearchSheetSession((s) => s + 1);
              setShowSearch(true);
            }}>
              <Ionicons name="search" size={22} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.headerIcon}
              onPress={() => setShowNotifications(true)}
            >
              <Ionicons name="notifications" size={22} color="#475569" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={styles.filterBubble}
            onPress={() => setShowSortSheet(true)}
            accessibilityLabel={t("community.feed.filterA11y")}
          >
            <Ionicons name="options-outline" size={20} color="#111827" />
          </TouchableOpacity>

          <View style={styles.tabsDivider} />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsScroll}
          >
            {TABS.map((tab) => {
              const active = tab === activeTab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.tabChip, active && styles.tabChipActive]}
                  onPress={() => setActiveTab(tab)}
                >
                  <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>
                    {feedTabLabel(t, tab)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <TouchableOpacity style={styles.composer} onPress={() => setShowCreatePost(true)}>
          <View style={styles.composerLeft}>
            <View style={styles.userAvatarShell}>
              <Ionicons name="person" size={22} color="#E5E7EB" />
            </View>
            <Text style={styles.composerText}>{t("community.feed.composerPlaceholder")}</Text>
          </View>

          <Ionicons name="image" size={24} color="#475569" />
        </TouchableOpacity>

        <FlatList
          data={filteredPosts}
          keyExtractor={(item) => item.id}
          renderItem={renderPostCard}
          showsVerticalScrollIndicator={false}
          style={styles.feedList}
          contentContainerStyle={styles.feedContent}
          ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
          ListFooterComponent={<View style={{ height: feedFooterPad }} />}
        />

        <Modal visible={showCreatePost} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.createSheet}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowCreatePost(false)}>
                  <Ionicons name="close" size={24} color="#111827" />
                </TouchableOpacity>

                <Text style={styles.modalTitle}>Tạo bài viết</Text>

                <TouchableOpacity
                  style={[
                    styles.postNowBtn,
                    !newPostHasContent && styles.postNowBtnDisabled,
                  ]}
                  onPress={handleCreatePost}
                >
                  <Text
                    style={[
                      styles.postNowText,
                      !newPostHasContent && styles.postNowTextDisabled,
                    ]}
                  >
                    Đăng
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.createUserRow}>
                  {renderAvatar("#22C55E", "person", 48)}

                  <View>
                    <Text style={styles.createUserName}>Bạn</Text>
                    <View style={styles.publicPill}>
                      <Ionicons name="earth-outline" size={13} color="#475569" />
                      <Text style={styles.publicPillText}>Công khai</Text>
                    </View>
                  </View>
                </View>

                <ImeSafeTextInput
                  ref={newPostInputRef}
                  remountToken={`np-${postComposerSession}`}
                  initialValue=""
                  onTyping={(text) => {
                    newPostLiveRef.current = text;
                    startTransition(() => bumpNewPostUi());
                  }}
                  multiline
                  placeholder="Hôm nay bạn muốn chia sẻ điều gì?"
                  placeholderTextColor="#9CA3AF"
                  style={styles.createInput}
                  textAlignVertical="top"
                />

                <Text style={styles.sectionLabel}>Chủ đề bài viết</Text>

                <View style={styles.topicOptionWrap}>
                  {TOPIC_OPTIONS.map((topic) => {
                    const active = topic === newPostTopic;
                    return (
                      <TouchableOpacity
                        key={topic}
                        style={[styles.topicOptionChip, active && styles.topicOptionChipActive]}
                        onPress={() => setNewPostTopic(topic)}
                      >
                        <Text
                          style={[
                            styles.topicOptionText,
                            active && styles.topicOptionTextActive,
                          ]}
                        >
                          {topic}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.attachCard}>
                  <Text style={styles.attachTitle}>Thêm vào bài viết</Text>

                  <View style={styles.attachActions}>
                    <TouchableOpacity style={styles.attachBtn}>
                      <Ionicons name="image-outline" size={22} color="#10B981" />
                      <Text style={styles.attachText}>Ảnh</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.attachBtn}>
                      <Ionicons name="happy-outline" size={22} color="#6366F1" />
                      <Text style={styles.attachText}>Cảm xúc</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.attachBtn}>
                      <Ionicons name="pricetag-outline" size={22} color="#3B82F6" />
                      <Text style={styles.attachText}>Hashtag</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <Modal visible={showComments} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.commentsSheet}>
              <View style={styles.commentsHandle} />

              <View style={styles.commentsHeader}>
                <Text style={styles.commentsTitle}>Bình luận</Text>
                <TouchableOpacity onPress={() => setShowComments(false)}>
                  <Ionicons name="close" size={22} color="#111827" />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.commentsBody}
              >
                {selectedPost?.comments.length ? (
                  selectedPost.comments.map((comment) => (
                    <View key={comment.id} style={styles.commentItem}>
                      <View style={styles.commentAvatar}>
                        <Ionicons name="person" size={16} color="#FFFFFF" />
                      </View>

                      <View style={styles.commentBubble}>
                        <Text style={styles.commentAuthor}>{comment.author}</Text>
                        <Text style={styles.commentText}>{comment.text}</Text>
                        <Text style={styles.commentTime}>{comment.time}</Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <View style={styles.emptyComments}>
                    <Ionicons name="chatbubble-outline" size={28} color="#9CA3AF" />
                    <Text style={styles.emptyCommentsTitle}>Chưa có bình luận nào</Text>
                    <Text style={styles.emptyCommentsSub}>
                      Hãy là người đầu tiên để lại bình luận cho bài viết này.
                    </Text>
                  </View>
                )}
              </ScrollView>

              <View style={styles.commentComposer}>
                <ImeSafeTextInput
                  ref={commentInputRef}
                  remountToken={`c-${selectedPostId ?? "none"}-${commentComposerSession}`}
                  initialValue=""
                  onTyping={(text) => {
                    commentLiveRef.current = text;
                    startTransition(() => bumpCommentUi());
                  }}
                  placeholder="Viết bình luận..."
                  placeholderTextColor="#9CA3AF"
                  style={styles.commentInput}
                />

                <TouchableOpacity
                  style={[styles.sendCommentBtn, !commentHasContent && { opacity: 0.45 }]}
                  disabled={!commentHasContent}
                  onPress={handleAddComment}
                >
                  <Ionicons name="send" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={showSearch} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.searchSheet}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowSearch(false)}>
                  <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Tìm kiếm cộng đồng</Text>
                <View style={{ width: 24 }} />
              </View>

              <View style={styles.searchInputWrap}>
                <Ionicons name="search" size={18} color="#94A3B8" />
                <ImeSafeTextInput
                  ref={searchInputRef}
                  remountToken={`s-${searchSheetSession}`}
                  initialValue={searchText}
                  onTyping={setSearchText}
                  placeholder="Tìm bài viết, chủ đề, người dùng..."
                  placeholderTextColor="#9CA3AF"
                  style={styles.searchInput}
                />
              </View>

              <Text style={styles.searchSectionTitle}>Gợi ý tìm kiếm</Text>

              <View style={styles.searchSuggestionWrap}>
                {["#ChiaSe", "#HoiDap", "#MeoVat", "CastNow", "casting", "chụp ảnh"].map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={styles.searchTag}
                    onPress={() => {
                      setSearchText(item);
                      searchInputRef.current?.setNativeValue(item);
                    }}
                  >
                    <Text style={styles.searchTagText}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={showNotifications} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.notificationsSheet}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowNotifications(false)}>
                  <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Thông báo</Text>
                <View style={{ width: 24 }} />
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {NOTIFICATIONS.map((item) => (
                  <View key={item.id} style={styles.notificationItem}>
                    <View
                      style={[
                        styles.notificationIcon,
                        { backgroundColor: `${item.color}18` },
                      ]}
                    >
                      <Ionicons name={item.icon} size={20} color={item.color} />
                    </View>

                    <View style={styles.notificationContent}>
                      <Text style={styles.notificationTitle}>{item.title}</Text>
                      <Text style={styles.notificationTime}>{item.time}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        <Modal visible={showSortSheet} animationType="slide" transparent onRequestClose={() => setShowSortSheet(false)}>
          <View style={styles.modalOverlay}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowSortSheet(false)} />
            <View style={[styles.sortSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={styles.sortHandle} />

              <Text style={styles.sortSheetTitle}>Sắp xếp theo</Text>

              <TouchableOpacity
                style={styles.sortRow}
                onPress={() => {
                  setSortMode("newest");
                }}
                activeOpacity={0.85}
              >
                <View style={styles.sortRowLeft}>
                  <Ionicons
                    name="filter"
                    size={22}
                    color={sortMode === "newest" ? "#4F46E5" : "#9CA3AF"}
                  />
                  <Text style={[styles.sortRowLabel, sortMode === "newest" && styles.sortRowLabelActive]}>
                    Mới nhất
                  </Text>
                </View>
                <View style={[styles.radioOuter, sortMode === "newest" && styles.radioOuterActive]}>
                  {sortMode === "newest" ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>

              <View style={styles.sortDivider} />

              <TouchableOpacity
                style={styles.sortRow}
                onPress={() => {
                  setSortMode("most_liked");
                }}
                activeOpacity={0.85}
              >
                <View style={styles.sortRowLeft}>
                  <Ionicons
                    name="heart-outline"
                    size={22}
                    color={sortMode === "most_liked" ? "#4F46E5" : "#9CA3AF"}
                  />
                  <Text style={[styles.sortRowLabel, sortMode === "most_liked" && styles.sortRowLabelActive]}>
                    Nhiều lượt thích nhất
                  </Text>
                </View>
                <View style={[styles.radioOuter, sortMode === "most_liked" && styles.radioOuterActive]}>
                  {sortMode === "most_liked" ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>

              <View style={styles.sortDivider} />

              <TouchableOpacity
                style={styles.sortRow}
                onPress={() => {
                  setSortMode("most_shared");
                }}
                activeOpacity={0.85}
              >
                <View style={styles.sortRowLeft}>
                  <Ionicons
                    name="share-social-outline"
                    size={22}
                    color={sortMode === "most_shared" ? "#4F46E5" : "#9CA3AF"}
                  />
                  <Text style={[styles.sortRowLabel, sortMode === "most_shared" && styles.sortRowLabelActive]}>
                    Nhiều lượt chia sẻ nhất
                  </Text>
                </View>
                <View style={[styles.radioOuter, sortMode === "most_shared" && styles.radioOuterActive]}>
                  {sortMode === "most_shared" ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sortCloseBtn}
                onPress={() => setShowSortSheet(false)}
                activeOpacity={0.88}
              >
                <Text style={styles.sortCloseBtnText}>Đóng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#EFEFEF",
  },

  container: {
    flex: 1,
    backgroundColor: "#EFEFEF",
  },

  feedList: {
    flex: 1,
  },

  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  screenTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#253246",
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },

  tabsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },

  filterBubble: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: "#EAEAEA",
    alignItems: "center",
    justifyContent: "center",
  },

  tabsDivider: {
    width: 1,
    height: 48,
    backgroundColor: "#D8D8D8",
    marginHorizontal: 12,
  },

  tabsScroll: {
    paddingRight: 16,
    gap: 12,
  },

  tabChip: {
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: "#94A3B8",
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8F8F8",
  },

  tabChipActive: {
    backgroundColor: "#4F46E5",
    borderColor: "#4F46E5",
  },

  tabChipText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#475569",
  },

  tabChipTextActive: {
    color: "#FFFFFF",
  },

  composer: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 14,
    backgroundColor: "#DDE3EA",
    borderRadius: 28,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  composerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  userAvatarShell: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: "#E9E9ED",
    borderWidth: 2,
    borderColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  composerText: {
    flex: 1,
    fontSize: 16,
    color: "#475569",
    fontWeight: "500",
  },

  feedContent: {
    paddingHorizontal: 0,
  },

  postCard: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E9E9E9",
  },

  postHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  postHeaderLeft: {
    flexDirection: "row",
    flex: 1,
    marginRight: 12,
  },

  postHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  iconBtnSmall: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },

  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },

  postMeta: {
    marginLeft: 12,
    flex: 1,
  },

  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  authorName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1F2937",
  },

  verifiedBadge: {
    width: 22,
    height: 22,
    borderRadius: 999,
    backgroundColor: "#12B76A",
    alignItems: "center",
    justifyContent: "center",
  },

  postTime: {
    marginTop: 4,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },

  postTitle: {
    marginTop: 14,
    fontSize: 21,
    lineHeight: 29,
    fontWeight: "800",
    color: "#253246",
    textTransform: "uppercase",
  },

  postContent: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 23,
    color: "#465467",
  },

  expandText: {
    marginTop: 8,
    fontSize: 14,
    color: "#00B455",
    fontWeight: "700",
    alignSelf: "flex-end",
  },

  singleImage: {
    marginTop: 14,
    width: "100%",
    height: 250,
    borderRadius: 16,
  },

  doubleImageRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 8,
  },

  doubleImage: {
    flex: 1,
    height: 210,
    borderRadius: 16,
  },

  gridWrap: {
    marginTop: 14,
    flexDirection: "row",
    gap: 8,
  },

  gridMainImage: {
    flex: 1.1,
    height: 250,
    borderRadius: 16,
  },

  gridSide: {
    flex: 0.9,
    gap: 8,
  },

  gridSmallImage: {
    width: "100%",
    height: 121,
    borderRadius: 16,
  },

  postTagRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  topicPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  topicPillIcon: {
    width: 18,
    height: 10,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: "#4F46E5",
  },

  topicPillText: {
    fontSize: 14,
    color: "#4F46E5",
    fontWeight: "700",
  },

  pinnedWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  pinnedText: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "600",
  },

  statsRow: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  statsText: {
    fontSize: 13,
    color: "#94A3B8",
    fontWeight: "500",
  },

  actionRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 12,
  },

  actionBtn: {
    minWidth: 92,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  actionBtnActive: {
    backgroundColor: "#FFF1E8",
  },

  actionText: {
    fontSize: 14,
    color: "#3F3F46",
    fontWeight: "600",
  },

  actionTextActive: {
    color: "#4F46E5",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    justifyContent: "flex-end",
  },

  sortSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 2,
  },

  sortHandle: {
    width: 40,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#D1D5DB",
    alignSelf: "center",
    marginBottom: 16,
  },

  sortSheetTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
  },

  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 4,
  },

  sortRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
    marginRight: 12,
  },

  sortRowLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },

  sortRowLabelActive: {
    color: "#4F46E5",
    fontWeight: "800",
  },

  sortDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E5E7EB",
    marginLeft: 4,
  },

  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },

  radioOuterActive: {
    borderColor: "#4F46E5",
  },

  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#4F46E5",
  },

  sortCloseBtn: {
    marginTop: 20,
    marginBottom: 4,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  sortCloseBtnText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#10B981",
  },

  createSheet: {
    height: "88%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },

  commentsSheet: {
    height: "76%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 20,
  },

  searchSheet: {
    height: "58%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },

  notificationsSheet: {
    height: "70%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },

  commentsHandle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#D1D5DB",
    alignSelf: "center",
    marginBottom: 12,
  },

  modalHeader: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },

  postNowBtn: {
    minWidth: 62,
    height: 36,
    borderRadius: 999,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },

  postNowBtnDisabled: {
    backgroundColor: "#E5E7EB",
  },

  postNowText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  postNowTextDisabled: {
    color: "#9CA3AF",
  },

  createUserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },

  createUserName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 6,
  },

  publicPill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  publicPillText: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "600",
  },

  createInput: {
    minHeight: 180,
    fontSize: 19,
    lineHeight: 28,
    color: "#111827",
    marginBottom: 18,
  },

  sectionLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },

  topicOptionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 22,
  },

  topicOptionChip: {
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  topicOptionChipActive: {
    borderColor: "#4F46E5",
    backgroundColor: "#EEF2FF",
  },

  topicOptionText: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "600",
  },

  topicOptionTextActive: {
    color: "#4F46E5",
  },

  attachCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FAFAFA",
    padding: 16,
  },

  attachTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },

  attachActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },

  attachBtn: {
    flex: 1,
    minHeight: 74,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEFF3",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  attachText: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "700",
  },

  commentsHeader: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  commentsTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },

  commentsBody: {
    paddingTop: 16,
    paddingBottom: 20,
    gap: 14,
  },

  commentItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },

  commentBubble: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  commentAuthor: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },

  commentText: {
    fontSize: 14,
    lineHeight: 21,
    color: "#374151",
  },

  commentTime: {
    marginTop: 6,
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },

  emptyComments: {
    paddingTop: 56,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyCommentsTitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },

  emptyCommentsSub: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 20,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 24,
  },

  commentComposer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 12,
  },

  commentInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    color: "#111827",
    fontSize: 14,
  },

  sendCommentBtn: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
  },

  searchInputWrap: {
    height: 50,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
  },

  searchSectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },

  searchSuggestionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  searchTag: {
    borderRadius: 999,
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  searchTagText: {
    fontSize: 13,
    color: "#4F46E5",
    fontWeight: "700",
  },

  notificationItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  notificationIcon: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitle: {
    fontSize: 14,
    lineHeight: 21,
    color: "#111827",
    fontWeight: "700",
  },

  notificationTime: {
    marginTop: 6,
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },
});
