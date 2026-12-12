'use client';

import React from 'react';
import AdminIconButton from './AdminIconButton';

export interface AdminTableActionsProps {
  onEdit?: () => void;
  onDelete?: () => void;
  onHistory?: () => void;
  onImage?: () => void;
  editDisabled?: boolean;
  deleteDisabled?: boolean;
  historyDisabled?: boolean;
  extra?: React.ReactNode;
}

export default function AdminTableActions({
  onEdit,
  onDelete,
  onHistory,
  onImage,
  editDisabled,
  deleteDisabled,
  historyDisabled,
  extra,
}: AdminTableActionsProps) {
  return (
    <div className="admin-table-actions flex items-center gap-1">
      {onImage ? <AdminIconButton variant="image" onClick={onImage} /> : null}
      {onEdit ? <AdminIconButton variant="edit" onClick={onEdit} disabled={editDisabled} /> : null}
      {onHistory ? (
        <AdminIconButton variant="history" onClick={onHistory} disabled={historyDisabled} />
      ) : null}
      {onDelete ? <AdminIconButton variant="delete" onClick={onDelete} disabled={deleteDisabled} /> : null}
      {extra}
    </div>
  );
}