import { Modal, ModalHeader, ModalBody, ModalFooter } from './Modal.jsx';

export function ConfirmDialog({ open, title, message, onConfirm, onCancel, danger = false }) {
  return (
    <Modal open={open} onClose={onCancel}>
      <ModalHeader title={title || 'Confirm'} onClose={onCancel} />
      <ModalBody>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>{message}</p>
      </ModalBody>
      <ModalFooter>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
        >Confirm</button>
      </ModalFooter>
    </Modal>
  );
}
