import crypto from 'node:crypto';
import {
  NotificationCategory,
  RoleCode,
  SupportCategory,
  SupportTicketStatus,
} from '@prisma/client';
import type { SupportTicketDTO, UserRole } from '@universal-ai-learning/shared';
import { engagementRepository } from '../../repositories/engagement.repository';
import { AppError } from '../../utils/AppError';
import { notificationAndReminderService } from '../notifications/notificationAndReminderService';

function mapTicketDTO(t: {
  id: string;
  ticketNumber: string;
  userId: string;
  category: SupportCategory;
  subject: string;
  description: string;
  attachmentUrl: string | null;
  relatedQuestionId: string | null;
  status: SupportTicketStatus;
  assignedAdminId: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  student?: { email: string | null; profile: { fullName: string } | null };
  responses: Array<{
    id: string;
    ticketId: string;
    authorId: string;
    authorRole: RoleCode;
    message: string;
    isInternalNote: boolean;
    createdAt: Date;
    author?: { profile: { fullName: string } | null };
  }>;
}): SupportTicketDTO {
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    userId: t.userId,
    studentEmail: t.student?.email ?? null,
    studentName: t.student?.profile?.fullName ?? null,
    category: t.category,
    subject: t.subject,
    description: t.description,
    attachmentUrl: t.attachmentUrl,
    relatedQuestionId: t.relatedQuestionId,
    status: t.status,
    assignedAdminId: t.assignedAdminId,
    resolvedAt: t.resolvedAt ? t.resolvedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    responses: t.responses.map((r) => ({
      id: r.id,
      ticketId: r.ticketId,
      authorId: r.authorId,
      authorName: r.author?.profile?.fullName ?? null,
      authorRole: r.authorRole as UserRole,
      message: r.message,
      isInternalNote: r.isInternalNote,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export class SupportService {
  async createTicket(
    userId: string,
    payload: {
      category: SupportCategory;
      subject: string;
      description: string;
      attachmentUrl?: string;
      relatedQuestionId?: string;
    },
  ): Promise<SupportTicketDTO> {
    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const created = await engagementRepository.createSupportTicket({
      ticketNumber,
      userId,
      category: payload.category,
      subject: payload.subject,
      description: payload.description,
      attachmentUrl: payload.attachmentUrl,
      relatedQuestionId: payload.relatedQuestionId,
    });

    await notificationAndReminderService.dispatchNotification({
      userId,
      category: NotificationCategory.SYSTEM,
      title: `Support Ticket Created (${ticketNumber})`,
      body: `We received your ${payload.category.replace(/_/g, ' ').toLowerCase()} ticket: "${payload.subject}".`,
      deepLink: `/support/tickets`,
    });

    return mapTicketDTO(created);
  }

  async listStudentTickets(userId: string): Promise<SupportTicketDTO[]> {
    const list = await engagementRepository.listStudentSupportTickets(userId);
    return list.map(mapTicketDTO);
  }

  async getStudentTicketDetail(
    ticketId: string,
    userId: string,
  ): Promise<SupportTicketDTO> {
    const ticket = await engagementRepository.findSupportTicketById(ticketId, false);
    if (!ticket || ticket.userId !== userId) {
      throw new AppError(404, 'NOT_FOUND', 'Support ticket not found');
    }
    return mapTicketDTO(ticket);
  }

  async addStudentReply(
    ticketId: string,
    userId: string,
    role: UserRole,
    message: string,
  ): Promise<SupportTicketDTO> {
    const ticket = await engagementRepository.findSupportTicketById(ticketId, false);
    if (!ticket || ticket.userId !== userId) {
      throw new AppError(404, 'NOT_FOUND', 'Support ticket not found');
    }
    if (ticket.status === SupportTicketStatus.CLOSED) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Closed tickets cannot receive replies');
    }

    await engagementRepository.addSupportResponse({
      ticketId: ticket.id,
      authorId: userId,
      authorRole: role as RoleCode,
      message,
      isInternalNote: false,
    });

    if (ticket.status === SupportTicketStatus.WAITING_FOR_STUDENT) {
      await engagementRepository.updateSupportTicketStatus(
        ticket.id,
        SupportTicketStatus.IN_PROGRESS,
      );
    }

    const refreshed = await engagementRepository.findSupportTicketById(ticket.id, false);
    return mapTicketDTO(refreshed!);
  }

  // --------------------------------------------------------------------------
  // ADMIN OPERATIONS
  // --------------------------------------------------------------------------

  async listAdminTickets(status?: SupportTicketStatus): Promise<SupportTicketDTO[]> {
    const list = await engagementRepository.listAdminSupportTickets(status);
    return list.map(mapTicketDTO);
  }

  async getAdminTicketDetail(ticketId: string): Promise<SupportTicketDTO> {
    const ticket = await engagementRepository.findSupportTicketById(ticketId, true);
    if (!ticket) {
      throw new AppError(404, 'NOT_FOUND', 'Support ticket not found');
    }
    return mapTicketDTO(ticket);
  }

  async addAdminReply(params: {
    ticketId: string;
    adminId: string;
    adminRole: UserRole;
    message: string;
    isInternalNote?: boolean;
    ipAddress?: string;
  }): Promise<SupportTicketDTO> {
    const ticket = await engagementRepository.findSupportTicketById(params.ticketId, true);
    if (!ticket) {
      throw new AppError(404, 'NOT_FOUND', 'Support ticket not found');
    }

    const isInternal = Boolean(params.isInternalNote);
    await engagementRepository.addSupportResponse({
      ticketId: ticket.id,
      authorId: params.adminId,
      authorRole: params.adminRole as RoleCode,
      message: params.message,
      isInternalNote: isInternal,
    });

    if (!isInternal && ticket.status === SupportTicketStatus.OPEN) {
      await engagementRepository.updateSupportTicketStatus(
        ticket.id,
        SupportTicketStatus.IN_PROGRESS,
        params.adminId,
      );
    }

    if (!isInternal) {
      await notificationAndReminderService.dispatchNotification({
        userId: ticket.userId,
        recipientEmail: ticket.student?.email ?? null,
        recipientName: ticket.student?.profile?.fullName ?? null,
        category: NotificationCategory.SYSTEM,
        title: `Support Reply (${ticket.ticketNumber})`,
        body: `An administrator replied to your ticket "${ticket.subject}".`,
        deepLink: '/support/tickets',
        sendPush: true,
      });
    }

    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: isInternal ? 'SUPPORT_INTERNAL_NOTE' : 'SUPPORT_REPLY_SENT',
      targetType: 'SUPPORT_TICKET',
      targetId: ticket.id,
      summary: `Responded to ticket ${ticket.ticketNumber}`,
      ipAddress: params.ipAddress,
    });

    const refreshed = await engagementRepository.findSupportTicketById(ticket.id, true);
    return mapTicketDTO(refreshed!);
  }

  async updateAdminTicketStatus(params: {
    ticketId: string;
    adminId: string;
    status: SupportTicketStatus;
    assignedAdminId?: string | null;
    ipAddress?: string;
  }): Promise<SupportTicketDTO> {
    const ticket = await engagementRepository.findSupportTicketById(params.ticketId, true);
    if (!ticket) {
      throw new AppError(404, 'NOT_FOUND', 'Support ticket not found');
    }

    await engagementRepository.updateSupportTicketStatus(
      ticket.id,
      params.status,
      params.assignedAdminId ?? params.adminId,
    );

    await notificationAndReminderService.dispatchNotification({
      userId: ticket.userId,
      category: NotificationCategory.SYSTEM,
      title: `Ticket ${ticket.ticketNumber} Status Updated`,
      body: `Status changed to ${params.status.replace(/_/g, ' ')}.`,
      deepLink: '/support/tickets',
    });

    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: 'SUPPORT_STATUS_UPDATED',
      targetType: 'SUPPORT_TICKET',
      targetId: ticket.id,
      summary: `Updated ticket ${ticket.ticketNumber} status to ${params.status}`,
      ipAddress: params.ipAddress,
    });

    const refreshed = await engagementRepository.findSupportTicketById(ticket.id, true);
    return mapTicketDTO(refreshed!);
  }
}

export const supportService = new SupportService();
