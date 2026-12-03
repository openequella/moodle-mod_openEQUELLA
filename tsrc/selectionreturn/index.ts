/** The return settings that locallib.php renders on the selection session form. */
interface SelectionReturnConfig {
    /** The only origin a selection is accepted from: that of the form's `data-equella-url`. */
    equellaOrigin: string;
    /** The form's `data-return-state`, which openEQUELLA sends back with the selection. */
    returnState: string;
    /** The hidden `tlelinks` field that carries the selection to callbackmulti.php. */
    selectionLinks: HTMLInputElement;
}

/**
 * Read the return settings that locallib.php renders on the selection session form.
 * @param form The selection session form.
 * @throws Error if the form lacks `data-equella-url`, `data-return-state` or a `tlelinks` field.
 */
const readSelectionReturnConfig = (form: HTMLFormElement): SelectionReturnConfig => {
    const { equellaUrl, returnState } = form.dataset;
    const selectionLinks = form.elements.namedItem('tlelinks');
    if (equellaUrl && returnState && selectionLinks instanceof HTMLInputElement) {
        return { equellaOrigin: new URL(equellaUrl).origin, returnState, selectionLinks };
    }

    throw new Error('Selection session form needs data-equella-url, data-return-state and a tlelinks field');
};

/**
 * Start an openEQUELLA selection session in the iframe, then submit the form with the user's selection.
 *
 * The form carries the sesskey, so only the session's own reply is accepted: a version 1
 * `oeq.selection` message from the iframe, sent from the `data-equella-url` origin and
 * carrying this form's return state. Any other message is ignored.
 *
 * @param iframe The iframe that shows the openEQUELLA selection session.
 * @param launchUrl The URL that starts the selection session in the iframe.
 * @param form The selection session form rendered by locallib.php, submitted to callbackmulti.php.
 */
export const launchOeqSelectionSession = (iframe: HTMLIFrameElement, launchUrl: string, form: HTMLFormElement): void => {
    const { equellaOrigin, returnState, selectionLinks } = readSelectionReturnConfig(form);

    const onMessage = ({ origin, source, data }: MessageEvent<Record<string, unknown> | null>) => {
        const isFromOeqIframe = origin === equellaOrigin && source === iframe.contentWindow;
        const isValidSelection = data?.type === 'oeq.selection' && data.version === 1 && data.state === returnState;
        if (isFromOeqIframe && isValidSelection) {
            window.removeEventListener('message', onMessage);
            selectionLinks.value = JSON.stringify(data.links);
            form.submit();
        }
    };

    // Listen before loading, so the chooser can never reply before the handler exists.
    window.addEventListener('message', onMessage);
    iframe.src = launchUrl;
};
