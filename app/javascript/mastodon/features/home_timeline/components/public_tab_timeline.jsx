/**
 * [홈 탭] "퍼블릭" 탭 내용
 *
 * 이 서버 사람들의 공개 글(로컬 타임라인) 중에서
 * 다른 글에 단 답글은 빼고, 스스로 "모"(맨 처음 글)인 글만 시간 순서(최신이 위)로 보여 준다.
 * 새 글은 실시간으로 들어온다.
 */
import PropTypes from 'prop-types';
import { useCallback, useEffect } from 'react';

import { FormattedMessage } from 'react-intl';

import { connectCommunityStream } from 'mastodon/actions/streaming';
import { expandCommunityTimeline } from 'mastodon/actions/timelines';
import { useAppDispatch } from 'mastodon/store';

import StatusListContainer from '../../ui/containers/status_list_container';

export const PublicTabTimeline = ({ multiColumn }) => {
  const dispatch = useAppDispatch();

  // 처음 열 때 글을 불러오고, 실시간 연결(새 글 자동 추가)을 시작한다.
  // 탭을 떠나면 실시간 연결을 끊는다.
  useEffect(() => {
    dispatch(expandCommunityTimeline());
    const disconnect = dispatch(connectCommunityStream());

    return () => disconnect?.();
  }, [dispatch]);

  // 아래로 스크롤하면 더 오래된 글 불러오기
  const handleLoadMore = useCallback(
    (maxId) => {
      dispatch(expandCommunityTimeline({ maxId }));
    },
    [dispatch],
  );

  return (
    <StatusListContainer
      timelineId='community'
      withoutReplies // 답글은 빼고 "모" 글만
      onLoadMore={handleLoadMore}
      trackScroll
      scrollKey='home_public_tab'
      bindToDocument={!multiColumn}
      emptyMessage={
        <FormattedMessage
          id='home.public_tab.empty'
          defaultMessage='No public posts yet.'
        />
      }
    />
  );
};

PublicTabTimeline.propTypes = {
  multiColumn: PropTypes.bool,
};
