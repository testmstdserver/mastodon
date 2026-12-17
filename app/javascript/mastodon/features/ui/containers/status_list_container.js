import { createSelector } from '@reduxjs/toolkit';
import { Map as ImmutableMap, List as ImmutableList } from 'immutable';
import { connect } from 'react-redux';

import { debounce } from 'lodash';

import { scrollTopTimeline, loadPending } from '@/mastodon/actions/timelines';
import { isNonStatusId } from '@/mastodon/actions/timelines_typed';
import StatusList from '@/mastodon/components/status_list';
import { me } from '@/mastodon/initial_state';
// [답글 이어 보기] 원글과 답글을 묶어 주는 함수
import { groupReplyThreads } from '@/mastodon/utils/home_thread_grouping';

const makeGetStatusIds = (pending = false) => createSelector([
  (state, { type }) => state.getIn(['settings', type], ImmutableMap()),
  (state, { withoutReplies }) => !!withoutReplies, // [홈 탭] true 면 답글을 뺀다 ("모" 글만)
  (state, { type, maxItems }) => {
    const items = state.getIn(['timelines', type, pending ? 'pendingItems' : 'items'], ImmutableList());

    if (maxItems) {
      return items.take(maxItems);
    }

    return items;
  },
  (state)           => state.get('statuses'),
], (columnSettings, withoutReplies, statusIds, statuses) => {
  return statusIds.filter(id => {
    if (isNonStatusId(id)) return true;

    const statusForId = statuses.get(id);

    // [홈 탭] 퍼블릭 탭: 다른 글에 단 답글은 빼고, 스스로 맨 처음 글("모")만 남긴다
    if (withoutReplies && statusForId.get('in_reply_to_id')) return false;

    // [채팅] DM(공개범위 direct)은 채팅 페이지에서만 보이도록 타임라인에서 뺀다 (내가 보낸 것 포함)
    if (statusForId.get('visibility') === 'direct') return false;

    if (statusForId.get('account') === me) return true;

    if (columnSettings.getIn(['shows', 'reblog']) === false && statusForId.get('reblog') !== null) {
      return false;
    }

    if (columnSettings.getIn(['shows', 'reply']) === false && statusForId.get('in_reply_to_id') !== null && statusForId.get('in_reply_to_account_id') !== me) {
      return false;
    }

    if (columnSettings.getIn(['shows', 'quote']) === false && statusForId.get('quote') !== null) {
      return false;
    }

    return true;
  });
});

// [답글 이어 보기]
// 홈 타임라인 + 설정이 켜져 있을 때만 글 목록을 덩어리 단위로 다시 짠다.
// createSelector 로 감싸서 목록/글/설정이 그대로면 다시 계산하지 않는다(성능).
const makeGetGroupedTimeline = () => createSelector([
  (state, { statusIds }) => statusIds,
  (state)                => state.get('statuses'),
  (state, { type })      => type === 'home' && state.getIn(['settings', 'home', 'thread', 'grouped'], true),
], (statusIds, statuses, enabled) => {
  if (!enabled) {
    return { ids: statusIds, links: null }; // 꺼져 있으면 원래 목록 그대로
  }

  return groupReplyThreads(statusIds, statuses);
});

const makeMapStateToProps = () => {
  const getStatusIds = makeGetStatusIds();
  const getPendingStatusIds = makeGetStatusIds(true);
  const getGroupedTimeline = makeGetGroupedTimeline(); // [답글 이어 보기]

  /**
   * @param {import('mastodon/store').RootState} state
   * @param {Object} props
   * @param {string} props.timelineId
   * @param {boolean} [props.initialLoadingState]
   * @param {number} [props.maxItems]
   * @param {boolean} [props.withoutReplies] [홈 탭] true 면 답글을 빼고 "모" 글만
   */
  const mapStateToProps = (state, { timelineId, initialLoadingState = true, maxItems, withoutReplies }) => {
    // [답글 이어 보기] 원래 목록을 받은 뒤 → 덩어리 단위로 재배열
    const grouped = getGroupedTimeline(state, {
      type: timelineId,
      statusIds: getStatusIds(state, { type: timelineId, maxItems, withoutReplies }),
    });

    return {
      statusIds: grouped.ids,
      threadLinks: grouped.links, // 각 글의 앞/뒤 연결 정보 (선 그리기용)
      lastId:    state.getIn(['timelines', timelineId, 'items'])?.findLast(id => !isNonStatusId(id)),
      isLoading: state.getIn(['timelines', timelineId, 'isLoading'], initialLoadingState),
      isPartial: state.getIn(['timelines', timelineId, 'isPartial'], false),
      hasMore:   state.getIn(['timelines', timelineId, 'hasMore']),
      numPending: getPendingStatusIds(state, { type: timelineId, withoutReplies }).size,
    };
  };

  return mapStateToProps;
};

const mapDispatchToProps = (dispatch, { timelineId }) => ({

  onScrollToTop: debounce(() => {
    dispatch(scrollTopTimeline(timelineId, true));
  }, 100),

  onScroll: debounce(() => {
    dispatch(scrollTopTimeline(timelineId, false));
  }, 100),

  onLoadPending: () => dispatch(loadPending(timelineId)),

});

export default connect(makeMapStateToProps, mapDispatchToProps)(StatusList);
