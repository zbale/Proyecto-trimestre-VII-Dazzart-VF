import ReactDOM from 'react-dom';
import React from 'react';
import '../../css/CSS/ModalProducto.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheckCircle } from '@fortawesome/free-solid-svg-icons';

export default function ModalPedidoCancelado({
  show,
  pedidoId,
  onClose
}) {
  if (!show) return null;

  const modal = (
    <div className="modal1" style={{ zIndex: 9999 }}>
      <div 
        className="modal-contenido" 
        style={{
          maxWidth: 400,
          minHeight: 0,
          flexDirection: 'column',
          gap: '1.5rem',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'transparent',
            border: 'none',
            fontSize: '1.8rem',
            cursor: 'pointer',
            color: '#999',
            padding: 0,
            width: 30,
            height: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title="Cerrar"
        >
          &times;
        </button>

        {/* Icono de éxito */}
        <div 
          style={{
            fontSize: '3.5rem',
            color: '#0084ff',
            marginBottom: '0.5rem'
          }}
        >
          <FontAwesomeIcon icon={faCheckCircle} />
        </div>

        {/* Título */}
        <div 
          style={{
            fontWeight: 'bold',
            fontSize: '1.4rem',
            color: '#222',
            textAlign: 'center'
          }}
        >
          ¡Pedido cancelado!
        </div>

        {/* Mensaje */}
        <div 
          style={{
            color: '#555',
            fontSize: '1rem',
            textAlign: 'center',
            lineHeight: '1.6'
          }}
        >
          <p style={{ marginBottom: '0.5rem' }}>
            El pedido <strong>#{pedidoId}</strong> ha sido cancelado correctamente.
          </p>
          <p style={{ marginBottom: 0, fontSize: '0.95rem', color: '#888' }}>
            Tu dinero será reembolsado en los próximos días.
          </p>
        </div>

        {/* Botón */}
        <button
          onClick={onClose}
          style={{
            padding: '0.75rem 2rem',
            background: '#0084ff',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            width: '100%',
            marginTop: '0.5rem'
          }}
          onMouseEnter={(e) => {
            e.target.style.background = '#0073e6';
            e.target.style.transform = 'translateY(-2px)';
          }}
          onMouseLeave={(e) => {
            e.target.style.background = '#0084ff';
            e.target.style.transform = 'translateY(0)';
          }}
        >
          Entendido
        </button>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modal, document.body);
}
