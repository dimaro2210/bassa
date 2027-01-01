import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Whether this post is open full screen. Kept in the browser history, so the
 * phone's Back button closes the picture instead of leaving the page.
 */
export function usePostViewer(postId: number) {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const viewing = state as { viewPost?: number; photo?: number } | null
  return {
    open: viewing?.viewPost === postId,
    photo: viewing?.photo ?? 0,
    show: (photo = 0) => navigate({ pathname, search }, { state: { viewPost: postId, photo } }),
    close: () => navigate(-1),
  }
}
