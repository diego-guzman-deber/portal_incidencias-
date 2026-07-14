<?php
/**
 * Avisa por correo cuando se registra una incidencia desde el portal.
 *
 *  - A Sistemas: el detalle completo de la incidencia.
 *  - Al empleado: confirmación con su número de ticket + enlace a sus incidencias.
 *
 * El envío usa el SMTP configurado en EspoCRM (Administración → Outbound Emails),
 * apuntado a Amazon SES. Las credenciales viven SOLO aquí, en el servidor:
 * nunca en el bundle del portal, que es público.
 *
 * IMPORTANTE — los correos se envían como HTML (isHtml = true) y además se
 * adjunta una versión en texto plano (bodyPlain). Antes se mandaba el cuerpo
 * como texto plano: si el cuerpo trae etiquetas, el cliente de correo las
 * muestra literalmente (se veían los <div> en el mensaje).
 *
 * INSTALACIÓN (ver deploy/espocrm/README.md):
 *   1. Subir a  <espocrm>/custom/Espo/Custom/Hooks/CIncidencia/SendNotification.php
 *   2. Administración → Rebuild (o `php rebuild.php` en la raíz de EspoCRM).
 */

namespace Espo\Custom\Hooks\CIncidencia;

use Espo\Core\Mail\EmailSender;
use Espo\Core\Utils\Log;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;

class SendNotification
{
    /** Buzón del área de Sistemas que recibe cada incidencia nueva. */
    private const SOPORTE_EMAIL = 'remberto.anez@grupoeldeber.com';

    /** URL pública del portal (sin barra final). Se usa para el enlace del correo. */
    private const PORTAL_URL = 'http://soporte-incidencias.grupoeldeber.com';

    public static int $order = 20;

    public function __construct(
        private EmailSender $emailSender,
        private EntityManager $entityManager,
        private Log $log
    ) {}

    public function afterSave(Entity $entity, array $options = []): void
    {
        // Solo al crear. Sin esto, cada cambio de estado dispararía otro correo.
        if (!$entity->isNew()) {
            return;
        }

        $this->log->warning('Portal incidencias: hook disparado para ' . $entity->getId());

        $ticket   = (string) ($entity->get('ticketId') ?: $entity->get('id'));
        $usuario  = (string) $entity->get('usuario');
        $correo   = (string) $entity->get('correo');
        $area     = (string) $entity->get('area');
        $articulo = (string) $entity->get('articulo');
        $problema = (string) $entity->get('problema');

        // --- Aviso a Sistemas ---------------------------------------------
        $filas = $this->filas([
            'Ticket'   => $ticket,
            'Usuario'  => $usuario,
            'Correo'   => $correo,
            'Área'     => $area,
            'Artículo' => $articulo,
        ]);

        $htmlSoporte = $this->plantilla(
            'Nueva incidencia registrada',
            "<p style=\"margin:0 0 16px;\">Se registró una incidencia desde el portal.</p>
             <table cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;font-size:14px;\">{$filas}</table>
             <p style=\"margin:20px 0 6px;font-weight:bold;\">Problema</p>
             <p style=\"margin:0;white-space:pre-wrap;\">" . $this->e($problema) . "</p>"
        );

        $textoSoporte = "Nueva incidencia registrada desde el portal.\n\n"
            . "Ticket:    {$ticket}\n"
            . "Usuario:   {$usuario}\n"
            . "Correo:    {$correo}\n"
            . "Área:      {$area}\n"
            . "Artículo:  {$articulo}\n\n"
            . "Problema:\n{$problema}\n";

        $this->enviar(
            self::SOPORTE_EMAIL,
            "[Incidencia {$ticket}] {$articulo} — {$usuario}",
            $htmlSoporte,
            $textoSoporte
        );

        // --- Confirmación al empleado -------------------------------------
        if ($correo === '') {
            return;
        }

        $enlace = self::PORTAL_URL . '/?correo=' . rawurlencode($correo);

        $htmlUsuario = $this->plantilla(
            'Recibimos tu incidencia',
            "<p style=\"margin:0 0 16px;\">Hola <strong>" . $this->e($usuario) . "</strong>:</p>
             <p style=\"margin:0 0 20px;\">Registramos tu incidencia y el departamento de Sistemas le dará seguimiento.</p>

             <table cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;background:#f1f5f9;border-radius:8px;margin:0 0 20px;\">
               <tr><td align=\"center\" style=\"padding:16px;\">
                 <div style=\"font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.5px;\">Tu número de ticket</div>
                 <div style=\"font-size:26px;font-weight:bold;color:#2563eb;padding-top:4px;\">" . $this->e($ticket) . "</div>
               </td></tr>
             </table>

             <p style=\"margin:0 0 6px;\"><strong>Artículo:</strong> " . $this->e($articulo) . "</p>
             <p style=\"margin:0 0 24px;white-space:pre-wrap;\"><strong>Problema:</strong> " . $this->e($problema) . "</p>

             <table cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td align=\"center\" bgcolor=\"#2563eb\" style=\"border-radius:8px;\">
               <a href=\"" . $this->e($enlace) . "\" target=\"_blank\"
                  style=\"display:inline-block;padding:12px 24px;font-size:14px;font-weight:bold;color:#ffffff;text-decoration:none;\">
                 Ver el estado de mis incidencias
               </a>
             </td></tr></table>

             <p style=\"margin:20px 0 0;font-size:12px;color:#94a3b8;\">
               Si el botón no funciona, copia este enlace:<br>" . $this->e($enlace) . "
             </p>"
        );

        $textoUsuario = "Hola {$usuario}:\n\n"
            . "Registramos tu incidencia y el departamento de Sistemas le dará seguimiento.\n\n"
            . "Tu número de ticket es: {$ticket}\n"
            . "Artículo: {$articulo}\n\n"
            . "Puedes ver el estado de todas tus incidencias aquí:\n{$enlace}\n\n"
            . "Grupo EL DEBER · Departamento de Sistemas\n";

        $this->enviar(
            $correo,
            "Recibimos tu incidencia — Ticket {$ticket}",
            $htmlUsuario,
            $textoUsuario
        );
    }

    /** Escapa texto para insertarlo en el HTML sin romperlo. */
    private function e(string $texto): string
    {
        return htmlspecialchars($texto, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** Construye las filas <tr> de la tabla de detalle. */
    private function filas(array $datos): string
    {
        $html = '';
        foreach ($datos as $etiqueta => $valor) {
            $html .= '<tr>'
                . '<td style="padding:6px 12px 6px 0;color:#64748b;white-space:nowrap;">'
                . $this->e((string) $etiqueta) . '</td>'
                . '<td style="padding:6px 0;color:#0f172a;font-weight:600;">'
                . $this->e((string) $valor) . '</td>'
                . '</tr>';
        }
        return $html;
    }

    /**
     * Envoltorio HTML del correo. Estilos EN LÍNEA a propósito: la mayoría de
     * clientes de correo (Outlook, Gmail) descartan las hojas de estilo <style>.
     */
    private function plantilla(string $titulo, string $contenido): string
    {
        return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
            . '<meta name="viewport" content="width=device-width,initial-scale=1"></head>'
            . '<body style="margin:0;padding:0;background:#f8fafc;">'
            . '<table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8fafc;padding:24px 12px;">'
            . '<tr><td align="center">'
            . '<table cellpadding="0" cellspacing="0" border="0" width="100%" '
            . 'style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;'
            . 'font-family:Arial,Helvetica,sans-serif;color:#0f172a;">'
            . '<tr><td style="padding:20px 24px;border-bottom:1px solid #e2e8f0;">'
            . '<span style="display:inline-block;background:#15803d;color:#ffffff;font-weight:bold;'
            . 'padding:5px 10px;border-radius:6px;font-size:13px;">EL DEBER</span>'
            . '<span style="padding-left:10px;font-size:13px;color:#64748b;">Soporte Técnico</span>'
            . '</td></tr>'
            . '<tr><td style="padding:24px;">'
            . '<h1 style="margin:0 0 16px;font-size:19px;">' . $this->e($titulo) . '</h1>'
            . $contenido
            . '</td></tr>'
            . '<tr><td style="padding:16px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;">'
            . 'Grupo EL DEBER · Departamento de Sistemas'
            . '</td></tr>'
            . '</table></td></tr></table></body></html>';
    }

    /**
     * Un fallo de SMTP no debe tumbar el registro de la incidencia: el usuario ya
     * tiene su ticket y el dato está guardado. Se loguea y se sigue.
     */
    private function enviar(string $para, string $asunto, string $html, string $texto): void
    {
        try {
            $email = $this->entityManager->getNewEntity('Email');

            $email->set([
                'to' => $para,
                'subject' => $asunto,
                'body' => $html,
                'bodyPlain' => $texto, // alternativa para clientes sin HTML
                'isHtml' => true,
            ]);

            $this->emailSender->send($email);
        } catch (\Throwable $e) {
            $this->log->error(
                'Portal incidencias: no se pudo enviar el correo a ' . $para
                    . ' — ' . $e->getMessage()
            );
        }
    }
}
