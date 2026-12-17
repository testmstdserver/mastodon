/**
 * [사람들] 탐색 > "사람들" 탭
 *
 * 원래는 "추천 팔로우"를 보여 주던 탭인데,
 * 이 서버에 가입된 사람 전체 목록을 보여 주도록 바꿨다.
 * 각 줄 오른쪽의 버튼으로 바로 팔로우/언팔로우할 수 있다.
 *
 * 목록은 채팅 참가자 고르기에서 쓰는 API(/api/v1/local_accounts)를 그대로 쓴다.
 * (정지·미인증·차단 관계 계정은 서버에서 이미 빠져서 온다)
 */
import { useEffect, useState } from 'react';

import { FormattedMessage } from 'react-intl';

import { fetchRelationships } from 'mastodon/actions/accounts';
import { importFetchedAccounts } from 'mastodon/actions/importer';
import { apiRequestGet } from 'mastodon/api';
import type { ApiAccountJSON } from 'mastodon/api_types/accounts';
import { Account } from 'mastodon/components/account';
import { LoadingIndicator } from 'mastodon/components/loading_indicator';
import { useIdentity } from 'mastodon/identity_context';
import { useAppDispatch } from 'mastodon/store';

export const LocalPeople: React.FC = () => {
  const dispatch = useAppDispatch();
  const { accountId: myId } = useIdentity();
  const [ids, setIds] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    apiRequestGet<ApiAccountJSON[]>('v1/local_accounts')
      .then((accounts) => {
        if (cancelled) return;

        // 나 자신은 팔로우할 수 없으니 목록에서 뺀다
        const others = accounts.filter((account) => account.id !== myId);
        const otherIds = others.map((account) => account.id);

        // 계정 정보를 저장소에 넣고, 팔로우 상태(팔로우 중인지)를 불러온다
        dispatch(importFetchedAccounts(others));
        dispatch(fetchRelationships(otherIds));

        setIds(otherIds);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [dispatch, myId]);

  if (failed) {
    return (
      <div className='explore__suggestions scrollable scrollable--flex'>
        <div className='empty-column-indicator'>
          <FormattedMessage
            id='explore.local_people.error'
            defaultMessage='Could not load people.'
          />
        </div>
      </div>
    );
  }

  if (ids === null) {
    return <LoadingIndicator />;
  }

  if (ids.length === 0) {
    return (
      <div className='explore__suggestions scrollable scrollable--flex'>
        <div className='empty-column-indicator'>
          <FormattedMessage
            id='explore.local_people.empty'
            defaultMessage='No one else is here yet.'
          />
        </div>
      </div>
    );
  }

  return (
    <div className='explore__suggestions scrollable' data-nosnippet>
      {ids.map((id) => (
        // withBio: 소개글 표시 / 오른쪽에 팔로우 버튼이 기본으로 붙는다
        <Account key={id} id={id} withBio withMenu={false} />
      ))}
    </div>
  );
};
