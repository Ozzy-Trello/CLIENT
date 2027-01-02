import { EmailFolder } from "@myTypes/email";
import { Badge, Button, Select } from "antd";
import { Archive, FileText, Folder, Inbox, LucideIcon, OctagonAlert, Send, Star, Trash2 } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  inbox: Inbox,
  starred: Star,
  sent: Send,
  drafts: FileText,
  archive: Archive,
  spam: OctagonAlert,
  trash: Trash2,
};

type Props = { folders: EmailFolder[]; selected: string; onSelect: (key: string) => void };

/** A dropdown on phones, a column of folders from `lg`. */
export default function EmailFolders({ folders, selected, onSelect }: Props) {
  return (
    <>
      <Select
        aria-label="Folder"
        value={selected}
        onChange={onSelect}
        options={folders.map(({ key, label, unread }) => ({
          value: key,
          label: unread ? `${label} (${unread})` : label,
        }))}
        className="w-full lg:!hidden"
      />
      <nav aria-label="Folder email" className="hidden flex-col gap-1 lg:flex">
        {folders.map(({ key, label, unread }) => {
          const Icon = ICONS[key] ?? Folder;
          return (
            <Button
              key={key}
              type="text"
              aria-current={key === selected ? "page" : undefined}
              icon={<Icon size={16} />}
              onClick={() => onSelect(key)}
              className={`!justify-start ${key === selected ? "!bg-blue-50 !font-semibold !text-blue-600" : ""}`}
            >
              <span className="min-w-0 flex-1 truncate text-left">{label}</span>
              <Badge count={unread} overflowCount={999} size="small" />
            </Button>
          );
        })}
      </nav>
    </>
  );
}
