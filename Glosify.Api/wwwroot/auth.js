document.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement && event.target.matches('[data-submit-on-change]')) {
        event.target.form?.requestSubmit();
    }
});
