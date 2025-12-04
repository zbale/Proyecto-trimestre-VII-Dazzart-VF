import ReactDOM from 'react-dom';
import React from 'react';
import '../../css/CSS/ModalProducto.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faExclamationTriangle, faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';

export default function ModalCancelarPedido({
  show,
  pedidoId,
  onConfirm,
  onCancel,
  isLoading = false
}) {
  if (!show) return null;

  const modal = (
    <div className="modal1" style={{ zIndex: 9999 }}>
      <div 
        className="modal-contenido" 
        style={{
          maxWidth: 450,
          minHeight: 0,
          flexDirection: 'column',
          gap: '1.5rem',
          alignItems: 'center',
          justifyContent: 'center',
          borderTop: '4px solid #dc3545'
        }}
      >
        <button
          onClick={onCancel}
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

        {/* Icono de advertencia */}
        <div 
          style={{
            fontSize: '3rem',
            color: '#dc3545',
            marginBottom: '0.5rem'
          }}
        >
          <FontAwesomeIcon icon={faExclamationTriangle} />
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
          ¿Cancelar pedido?
        </div>

        {/* Mensaje */}
        <div 
          style={{
            color: '#555',
            fontSize: '1rem',
            textAlign: 'center',
            lineHeight: '1.5'
          }}
        >
          <p style={{ marginBottom: '1rem' }}>
            El pedido <strong>#{pedidoId}</strong> será cancelado.
          </p>
          <p style={{ marginBottom: 0, fontSize: '0.95rem', color: '#888' }}>
            Esta acción no se puede deshacer. ¿Estás seguro de continuar?
          </p>
        </div>

        {/* Botones */}
        <div 
          style={{
            display: 'flex',
            gap: '1rem',
            width: '100%',
            marginTop: '0.5rem'
          }}
        >
          <button
            onClick={onCancel}
            disabled={isLoading}
            style={{
              flex: 1,
              padding: '0.75rem 1.5rem',
              background: '#fff',
              color: '#666',
              border: '2px solid #ddd',
              borderRadius: '6px',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              opacity: isLoading ? 0.6 : 1
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.target.style.background = '#f5f5f5';
                e.target.style.borderColor = '#999';
              }
            }}
            onMouseLeave={(e) => {
              e.target.style.background = '#fff';
              e.target.style.borderColor = '#ddd';
            }}
          >
            <FontAwesomeIcon icon={faTimes} style={{ marginRight: '0.5rem' }} />
            No, volver
          </button>

          <button
            onClick={onConfirm}
            disabled={isLoading}
            style={{
              flex: 1,
              padding: '0.75rem 1.5rem',
              background: '#dc3545',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              opacity: isLoading ? 0.7 : 1
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.target.style.background = '#c82333';
                e.target.style.transform = 'translateY(-2px)';
              }
            }}
            onMouseLeave={(e) => {
              e.target.style.background = '#dc3545';
              e.target.style.transform = 'translateY(0)';
            }}
          >
            {isLoading ? (
              <>
                <span style={{ marginRight: '0.5rem' }}>Cancelando...</span>
                <span style={{ animation: 'spin 1s linear infinite' }}>⟳</span>
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faCheck} style={{ marginRight: '0.5rem' }} />
                Sí, cancelar
              </>
            )}
          </button>
        </div>

        {/* Aviso adicional */}
        <div 
          style={{
            background: '#fff3cd',
            border: '1px solid #ffc107',
            borderRadius: '4px',
            padding: '0.75rem 1rem',
            fontSize: '0.9rem',
            color: '#856404',
            width: '100%',
            textAlign: 'center',
            marginTop: '0.5rem'
          }}
        >
          ℹ️ Se procesará inmediatamente
        </div>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );

  return ReactDOM.createPortal(modal, document.body);
}
