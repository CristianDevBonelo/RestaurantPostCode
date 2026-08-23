import type { OperationalActor, OperationsEventMessage } from './types';

export type OperationalFeedbackTone = 'incoming' | 'confirmation';

export interface OperationalFeedback {
  title: string;
  message: string;
  tone: OperationalFeedbackTone;
}

function isCashierLike(actor: OperationalActor) {
  return actor === 'administrador' || actor === 'cajero';
}

export function resolveOperationalFeedback(event: OperationsEventMessage, actor: OperationalActor): OperationalFeedback | null {
  if (event.type === 'connected') {
    return null;
  }

  if (event.type === 'order-sent-to-kitchen' && actor === 'cocina') {
    return {
      title: 'Nuevo pedido en espera',
      message: 'Mesero envió un pedido a cocina. Revísalo y cámbialo a preparación cuando realmente empieces a trabajarlo.',
      tone: 'incoming',
    };
  }

  if (event.type === 'order-sent-to-kitchen' && isCashierLike(actor)) {
    return {
      title: 'Pedido enviado a cocina',
      message: 'Mesero confirmó un pedido. Caja ya puede seguir su avance operativo hasta el cobro.',
      tone: 'incoming',
    };
  }

  if ((event.type === 'order-opened' || event.type === 'order-item-added' || event.type === 'customer-qr-order-created') && actor === 'cocina') {
    return {
      title: 'Nuevo flujo para cocina',
      message: 'Entró un pedido nuevo o una actualización de pedido que requiere atención de producción.',
      tone: 'incoming',
    };
  }

  if ((event.type === 'order-opened' || event.type === 'order-item-added' || event.type === 'customer-qr-order-created') && isCashierLike(actor)) {
    return {
      title: 'Movimiento operativo',
      message: 'Se registró un pedido nuevo o una actualización que impacta caja y seguimiento operativo.',
      tone: 'incoming',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'cocina' && actor === 'mesero' && event.toStatus === 'ready') {
    return {
      title: 'Pedido listo para entregar',
      message: 'Cocina dejó un pedido listo. Revisa la lista de pedidos listos y confirma la entrega en mesa.',
      tone: 'incoming',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'cocina' && actor === 'mesero' && event.toStatus === 'preparing') {
    return {
      title: 'Cocina inició preparación',
      message: 'Cocina aceptó el pedido y ya empezó la preparación. Puedes seguirlo desde el módulo de pedidos.',
      tone: 'confirmation',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'cocina' && isCashierLike(actor) && event.toStatus === 'preparing') {
    return {
      title: 'Pedido en preparación',
      message: 'Cocina cambió un pedido a preparación. Caja puede seguir el avance operativo desde este punto.',
      tone: 'confirmation',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'cocina' && isCashierLike(actor) && event.toStatus === 'ready') {
    return {
      title: 'Pedido listo en cocina',
      message: 'Cocina marcó un pedido como listo. Espera confirmación de entrega del mesero para habilitar cobro.',
      tone: 'incoming',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'cocina' && (isCashierLike(actor) || actor === 'mesero')) {
    return {
      title: actor === 'mesero' ? 'Cocina actualizó un pedido' : 'Estado de cocina actualizado',
      message: actor === 'mesero'
        ? 'Revisa servicio: cocina cambió el estado de un pedido y puede requerir seguimiento o entrega.'
        : 'Cocina cambió el estado de un pedido. Caja ya puede prepararse para seguimiento o cobro posterior.',
      tone: 'confirmation',
    };
  }

  if (event.type === 'order-status-updated' && event.actor === 'mesero' && isCashierLike(actor)) {
    return {
      title: 'Entrega confirmada',
      message: 'Mesero confirmó un cambio operativo del pedido. Revisa la cuenta si ya corresponde cobrar.',
      tone: 'confirmation',
    };
  }

  if (event.type === 'service-alert-created' && isCashierLike(actor)) {
    return {
      title: 'Nueva solicitud de mesa',
      message: 'Entró una alerta operativa desde mesero o QR. Revisa notificaciones para actuar.',
      tone: 'incoming',
    };
  }

  if (event.type === 'order-paid' && actor === 'mesero') {
    return {
      title: 'Cuenta pagada',
      message: 'Caja registró el pago de una cuenta. Puedes cerrar seguimiento de servicio en mesa.',
      tone: 'confirmation',
    };
  }

  return null;
}