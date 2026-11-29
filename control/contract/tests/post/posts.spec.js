// posts: the wall's posts and the comments on them, one block per operation, after the helpers they share.
// No operation creates a post or a comment (people post from the app, as themselves), so a new instance holds none:
// these specs check what the operations answer on that, and everything they refuse.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const reason = (error) => String((error && error.message) || error);
// How a call was refused: its code (ContractOperationInvokeError.CODES) and its reason; fails the spec when the call succeeds.
const refusal = (promise) => promise.then(() => { fail('expected the call to be refused'); return {}; },
  (error) => ({ code: (error && error.code) || 'unknown', reason: reason(error) }));
// What a refusal is expected to be: its code, and a reason naming the text given.
const refused = (code, text) => ({ code, reason: jasmine.stringContaining(text) });
const unique = (label) => `Post ${label} (${contract.host}) ${Date.now()}`;
// An id shaped like a real one that no post has.
const NO_ID = '000000000000000000000000';
const NO_EMAIL = 'nobody.contract.test@example.com';
// The posts the contract's own read finds with that exact text.
const postsWithText = async (text) => (await call('searchPosts', { text })).posts;
// Removing a post or a comment announces it and tells the widget: nothing here answers those, so spies stand in.
const standIn = () => {
  spyOn(buildfire.services.contract.events, 'send').and.callFake((eventName, data, callback) => callback && callback(null, []));
  spyOn(buildfire.messaging, 'sendMessageToWidget');
};

contract.describe('searchPosts', () => {
  const aPage = (page) => ({
    posts: jasmine.any(Array), total: jasmine.any(Number), page, hasMore: jasmine.any(Boolean),
  });

  it('shows the posts, a page at a time, with how many there are', async () => {
    const result = await call('searchPosts', {});
    expect(result).toEqual(jasmine.objectContaining(aPage(0)));
    expect(result.posts.length).toBeLessThanOrEqual(20);
    expect(result.total).toBeGreaterThanOrEqual(result.posts.length);
  });

  it('narrows to a wall, a text and a person, on the page asked for', async () => {
    const result = await call('searchPosts', {
      wallId: '', text: unique('text'), userId: [contract.user._id], page: 0, pageSize: 20,
    });
    expect(result).toEqual({ posts: [], total: 0, page: 0, hasMore: false });
  });

  it('finds no post for a text nobody posted', async () => {
    expect(await postsWithText(unique('nothing'))).toEqual([]);
  });

  it('shows the page asked for', async () => {
    expect(await call('searchPosts', { text: unique('page'), page: 3, pageSize: 5 })).toEqual({ posts: [], total: 0, page: 3, hasMore: false });
  });

  it('still takes a person given on their own rather than in a list', async () => {
    expect(await call('searchPosts', { text: unique('single'), userId: contract.user._id })).toEqual(jasmine.objectContaining({ posts: [], total: 0 }));
  });

  // The app user is one of the test app's users, so their email is found; the control panel's user need not be one.
  if (contract.host === 'widget') {
    it('takes a person by their email', async () => {
      const { email } = contract.user;
      expect(await call('searchPosts', { text: unique('email'), userId: [email] })).toEqual(jasmine.objectContaining({ posts: [], total: 0 }));
    });
  }

  it('takes several people', async () => {
    expect(await call('searchPosts', { text: unique('people'), userId: [contract.user._id, '6ad6624a418cfa5ac8b30001'] })).toEqual(jasmine.objectContaining({ posts: [], total: 0 }));
  });

  describe('refuses', () => {
    it('an email no app user has', async () => {
      expect(await refusal(call('searchPosts', { userId: [NO_EMAIL] }))).toEqual(refused('notFound', NO_EMAIL));
    });

    it('a wall id that is not text', async () => {
      expect(await refusal(call('searchPosts', { wallId: 5 }))).toEqual(refused('validation', 'wallId'));
    });

    it('a text that is not text', async () => {
      expect(await refusal(call('searchPosts', { text: 5 }))).toEqual(refused('validation', 'text'));
    });

    it('a person that is not an id or an email', async () => {
      expect(await refusal(call('searchPosts', { userId: [5] }))).toEqual(refused('validation', 'userId'));
    });

    it('a page before the first', async () => {
      expect(await refusal(call('searchPosts', { page: -1 }))).toEqual(refused('validation', 'page'));
    });

    it('a page that is not a whole number', async () => {
      expect(await refusal(call('searchPosts', { page: 1.5 }))).toEqual(refused('validation', 'page'));
    });

    it('pages of no posts', async () => {
      expect(await refusal(call('searchPosts', { pageSize: 0 }))).toEqual(refused('validation', 'pageSize'));
    });

    it('pages of more than 50 posts', async () => {
      expect(await refusal(call('searchPosts', { pageSize: 51 }))).toEqual(refused('validation', 'pageSize'));
    });

    it('a page size that is not a number', async () => {
      expect(await refusal(call('searchPosts', { pageSize: '20' }))).toEqual(refused('validation', 'pageSize'));
    });
  });
});

// controlBackground only: this block runs in the control frame.
contract.describe('deletePost', () => {
  beforeEach(standIn);

  describe('refuses, and removes nothing', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('a text no post has', async () => {
      const postText = unique('missing');
      expect(await refusal(call('deletePost', { postText }))).toEqual(refused('notFound', postText));
    });

    it('a text no post has, on the wall and by the person given', async () => {
      const postText = unique('narrowed');
      expect(await refusal(call('deletePost', { postText, wallId: '', userId: [contract.user._id] }))).toEqual(refused('notFound', postText));
    });

    it('without the post text', async () => {
      expect(await refusal(call('deletePost', {}))).toEqual(refused('validation', 'postText'));
    });

    it('with no post text', async () => {
      expect(await refusal(call('deletePost', { postText: null }))).toEqual(refused('validation', 'postText'));
    });

    it('with an empty post text', async () => {
      expect(await refusal(call('deletePost', { postText: '' }))).toEqual(refused('validation', 'postText'));
    });

    it('a post text that is not text', async () => {
      expect(await refusal(call('deletePost', { postText: 5 }))).toEqual(refused('validation', 'postText'));
    });

    it('a wall id that is not text', async () => {
      expect(await refusal(call('deletePost', { postText: unique('wall'), wallId: 5 }))).toEqual(refused('validation', 'wallId'));
    });

    it('more than one person', async () => {
      expect(await refusal(call('deletePost', { postText: unique('two people'), userId: [contract.user._id, '6ad6624a418cfa5ac8b30001'] })))
        .toEqual(refused('validation', 'userId'));
    });

    it('an email no app user has', async () => {
      expect(await refusal(call('deletePost', { postText: unique('email'), userId: [NO_EMAIL] }))).toEqual(refused('notFound', NO_EMAIL));
    });
  });
});

// controlBackground only.
contract.describe('deletePostAdvanced', () => {
  beforeEach(standIn);

  describe('refuses, and removes nothing', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('an id no post has', async () => {
      expect(await refusal(call('deletePostAdvanced', { postId: NO_ID }))).toEqual(refused('notFound', NO_ID));
    });

    it('without the post id', async () => {
      expect(await refusal(call('deletePostAdvanced', {}))).toEqual(refused('validation', 'postId'));
    });

    it('with no post id', async () => {
      expect(await refusal(call('deletePostAdvanced', { postId: null }))).toEqual(refused('validation', 'postId'));
    });

    it('with an empty post id', async () => {
      expect(await refusal(call('deletePostAdvanced', { postId: '' }))).toEqual(refused('validation', 'postId'));
    });

    it('a post id that is not text', async () => {
      expect(await refusal(call('deletePostAdvanced', { postId: 5 }))).toEqual(refused('validation', 'postId'));
    });
  });
});

// controlBackground only.
contract.describe('deletePostsAdvanced', () => {
  beforeEach(standIn);

  describe('refuses the whole list, and removes none of it', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('when a post no longer exists', async () => {
      expect(await refusal(call('deletePostsAdvanced', { posts: [{ postId: NO_ID }] }))).toEqual(refused('notFound', NO_ID));
    });

    it('when the same post is listed twice', async () => {
      expect((await refusal(call('deletePostsAdvanced', { posts: [{ postId: NO_ID }, { postId: NO_ID }] }))).code).toBe('validation');
    });

    it('when an entry has no post id', async () => {
      expect(await refusal(call('deletePostsAdvanced', { posts: [{ postId: NO_ID }, {}] }))).toEqual(refused('validation', 'postId'));
    });

    it('when it is empty', async () => {
      expect(await refusal(call('deletePostsAdvanced', { posts: [] }))).toEqual(refused('validation', 'posts'));
    });

    it('when it holds more than 50 entries', async () => {
      const posts = Array.from({ length: 51 }, () => ({ postId: NO_ID }));
      expect(await refusal(call('deletePostsAdvanced', { posts }))).toEqual(refused('validation', 'posts'));
    });

    it('when there is no list', async () => {
      expect(await refusal(call('deletePostsAdvanced', {}))).toEqual(refused('validation', 'posts'));
    });
  });
});

// controlBackground only. Comments are reached through the post they are on, so they are posts' operations.
contract.describe('deleteComment', () => {
  beforeEach(standIn);

  describe('refuses, and removes nothing', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('a text no comment has', async () => {
      const commentText = unique('missing');
      expect(await refusal(call('deleteComment', { commentText }))).toEqual(refused('notFound', commentText));
    });

    it('a text no comment has, on the post and by the person given', async () => {
      const commentText = unique('narrowed');
      expect(await refusal(call('deleteComment', { commentText, postText: unique('post'), userId: [contract.user._id] })))
        .toEqual(refused('notFound', commentText));
    });

    it('without the comment text', async () => {
      expect(await refusal(call('deleteComment', {}))).toEqual(refused('validation', 'commentText'));
    });

    it('with no comment text', async () => {
      expect(await refusal(call('deleteComment', { commentText: null }))).toEqual(refused('validation', 'commentText'));
    });

    it('with an empty comment text', async () => {
      expect(await refusal(call('deleteComment', { commentText: '' }))).toEqual(refused('validation', 'commentText'));
    });

    it('a comment text that is not text', async () => {
      expect(await refusal(call('deleteComment', { commentText: 5 }))).toEqual(refused('validation', 'commentText'));
    });

    it('a post text that is not text', async () => {
      expect(await refusal(call('deleteComment', { commentText: unique('post text'), postText: 5 }))).toEqual(refused('validation', 'postText'));
    });

    it('more than one person', async () => {
      expect(await refusal(call('deleteComment', { commentText: unique('two people'), userId: [contract.user._id, '6ad6624a418cfa5ac8b30001'] })))
        .toEqual(refused('validation', 'userId'));
    });

    it('an email no app user has', async () => {
      expect(await refusal(call('deleteComment', { commentText: unique('email'), userId: [NO_EMAIL] }))).toEqual(refused('notFound', NO_EMAIL));
    });
  });
});

// controlBackground only.
contract.describe('deleteCommentAdvanced', () => {
  beforeEach(standIn);

  describe('refuses, and removes nothing', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('a post id no post has', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: NO_ID, commentId: 'comment-1' }))).toEqual(refused('notFound', NO_ID));
    });

    it('without the post id', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { commentId: 'comment-1' }))).toEqual(refused('validation', 'postId'));
    });

    it('with an empty post id', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: '', commentId: 'comment-1' }))).toEqual(refused('validation', 'postId'));
    });

    it('without the comment id', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: NO_ID }))).toEqual(refused('validation', 'commentId'));
    });

    it('with no comment id', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: NO_ID, commentId: null }))).toEqual(refused('validation', 'commentId'));
    });

    it('with an empty comment id', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: NO_ID, commentId: '' }))).toEqual(refused('validation', 'commentId'));
    });

    it('a comment id that is not text', async () => {
      expect(await refusal(call('deleteCommentAdvanced', { postId: NO_ID, commentId: 5 }))).toEqual(refused('validation', 'commentId'));
    });
  });
});

// controlBackground only.
contract.describe('deleteCommentsAdvanced', () => {
  beforeEach(standIn);

  describe('refuses the whole list, and removes none of it', () => {
    afterEach(() => {
      expect(buildfire.services.contract.events.send).not.toHaveBeenCalled();
    });

    it('when a comment no longer exists', async () => {
      expect(await refusal(call('deleteCommentsAdvanced', { comments: [{ postId: NO_ID, commentId: 'comment-1' }] }))).toEqual(refused('notFound', NO_ID));
    });

    it('when the same comment is listed twice', async () => {
      const comments = [{ postId: NO_ID, commentId: 'comment-1' }, { postId: NO_ID, commentId: 'comment-1' }];
      expect((await refusal(call('deleteCommentsAdvanced', { comments }))).code).toBe('validation');
    });

    it('when an entry has no comment id', async () => {
      const comments = [{ postId: NO_ID, commentId: 'comment-1' }, { postId: NO_ID }];
      expect(await refusal(call('deleteCommentsAdvanced', { comments }))).toEqual(refused('validation', 'commentId'));
    });

    it('when an entry has no post id', async () => {
      expect(await refusal(call('deleteCommentsAdvanced', { comments: [{ commentId: 'comment-1' }] }))).toEqual(refused('validation', 'postId'));
    });

    it('when it is empty', async () => {
      expect(await refusal(call('deleteCommentsAdvanced', { comments: [] }))).toEqual(refused('validation', 'comments'));
    });

    it('when it holds more than 50 entries', async () => {
      const comments = Array.from({ length: 51 }, (value, index) => ({ postId: NO_ID, commentId: `comment-${index}` }));
      expect(await refusal(call('deleteCommentsAdvanced', { comments }))).toEqual(refused('validation', 'comments'));
    });
  });
});
