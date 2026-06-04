/** Map stored Vietnamese topic labels → i18n keys (AsyncStorage keeps VI keys). */
export const COMMUNITY_TOPIC_I18N: Record<string, string> = {
  "Tin tức": "community.topics.news",
  "Hỏi đáp": "community.topics.qa",
  "Mẹo vặt": "community.topics.tips",
  "Quà tặng": "community.topics.gifts",
  "Chia sẻ": "community.topics.share",
  "Giải trí": "community.topics.fun",
  "Dịch vụ": "community.topics.services",
  "CastNow — Cộng đồng": "community.topics.castnow",
  "Mẹ Thông Thái": "community.topics.wiseMom",
  "Hội Công Sở": "community.topics.office",
};

export function communityTopicLabel(
  t: (key: string) => string,
  storedTopic: string,
): string {
  const key = COMMUNITY_TOPIC_I18N[storedTopic];
  return key ? t(key) : storedTopic;
}

/** Tab labels on community feed (stored keys stay Vietnamese). */
export const FEED_TAB_I18N: Record<string, string> = {
  "Đề xuất": "community.feed.tabSuggested",
  "Tin tức": "community.topics.news",
  "Hỏi đáp": "community.topics.qa",
  "Chia sẻ": "community.topics.share",
  "Mẹo vặt": "community.topics.tips",
  "Dịch vụ": "community.topics.services",
  "Đang hot": "community.feed.tabHot",
};

export function feedTabLabel(t: (key: string) => string, tab: string): string {
  const key = FEED_TAB_I18N[tab];
  return key ? t(key) : tab;
}
