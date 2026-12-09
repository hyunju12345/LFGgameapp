import { useSyncExternalStore } from "react";
import { usePreviewParties } from "./party-preview";
import type { AppNotification } from "./data";
import { gameById } from "./data";
import { useStore } from "./store";

type Notification = AppNotification;
const previewNotifications: Notification[] = [
  { id: "accepted-friend-eric", kind: "friend-accepted", targetId: "eric", name: "Eric", title: "Eric accepted your friend request", detail: "You’re now friends" },
  { id: "accepted-invite-ian", kind: "invite-accepted", targetId: "team-korea", name: "Ian", title: "Ian accepted your party invitation", detail: "Team Korea" },
  { id: "friend-mario", kind: "friend", targetId: "mario", name: "Mario", title: "Mario sent you a friend request", detail: "Similar rank · Casual play" },
  { id: "party-may", kind: "party", targetId: "preview-party", name: "May", title: "May invited you to a party", detail: "May’s game · League of Legends" },
  { id: "friend-jinwoo", kind: "friend", targetId: "jinwoo", name: "Jinwoo", title: "Jinwoo sent you a friend request", detail: "Similar rank · Same goals" },
];
let completed: string[] = [];
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function useNotifications() {
  const { data, demo } = useStore();
  const previews = usePreviewParties();
  const parties = demo ? previews : data.parties;
  const requests: Notification[] = parties.filter(party => party.owner === data.user.id).flatMap(party => (party.joinRequests || []).map(player => ({ id: `request-${party.id}-${player.id}`, kind: "join-request" as const, targetId: party.id, name: player.name, title: `${player.name} requested to join`, detail: party.name })));
  const dismissed = useSyncExternalStore(subscribe, () => completed, () => completed);
  const demoInvites: Notification[] = demo ? parties.filter(party => party.invited && !party.members.some(member => member.id === data.user.id)).map(party => ({ id: `invite-${party.id}`, kind: "party", targetId: party.id, name: data.users.find(player => player.id === party.owner)?.name || "Player", title: `${data.users.find(player => player.id === party.owner)?.name || "A player"} invited you to a party`, detail: `${party.name} · ${gameById(party.game).name}` })) : [];
  const notifications: Notification[] = [...requests, ...demoInvites, ...(demo ? previewNotifications.filter(item => !dismissed.includes(item.id) && (item.kind !== "friend" || data.users.some(user => user.id === item.targetId && user.friendStatus === "pending" && user.incoming))) : [
    ...(data.notifications || []),
    ...data.users.filter(user => user.incoming && user.friendStatus === "pending").map(user => ({
      id: `friend-${user.id}`, kind: "friend" as const, targetId: user.id, name: user.name,
      title: `${user.name} sent you a friend request`, detail: user.reason || "Connect and play together",
    })),
    ...data.parties.filter(party => party.invited && !party.members.some(member => member.id === data.user.id)).map(party => {
      const owner = data.users.find(user => user.id === party.owner)?.name || "A player";
      return { id: `party-${party.id}`, kind: "party" as const, targetId: party.id, name: owner,
        title: `${owner} invited you to a party`, detail: `${party.name} · ${gameById(party.game).name}` };
    }),
  ])];
  return { notifications, completePreview: (id: string) => { completed = [...completed, id]; listeners.forEach(listener => listener()); } };
}
