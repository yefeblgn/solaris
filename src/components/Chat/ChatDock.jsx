import { AnimatePresence } from 'framer-motion';
import ChatPane from './ChatPane';
import GroupChatPane from '../Groups/GroupChatPane';
import { useUI } from '../../store/useUI';

export default function ChatDock() {
  const { openPaneIds, openGroupPaneIds, socialCollapsed } = useUI();
  const rightOffset = socialCollapsed ? 76 : 276;

  return (
    <div
      className="fixed bottom-[var(--progress-h,0px)] flex flex-row items-end gap-2 px-3 z-[200] pointer-events-none transition-[bottom,right] duration-200 ease-in-out"
      style={{ right: rightOffset }}
    >
      <AnimatePresence>
        {openPaneIds.map((peerId) => (
          <ChatPane key={`dm-${peerId}`} peerId={peerId} />
        ))}
        {(openGroupPaneIds || []).map((groupId) => (
          <GroupChatPane key={`grp-${groupId}`} groupId={groupId} />
        ))}
      </AnimatePresence>
    </div>
  );
}
