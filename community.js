(() => {
  const button = document.querySelector(".copy-invite");
  const invite = document.querySelector("#invite-url");
  const result = document.querySelector(".copy-result");
  let timer;
  button.hidden = false;
  button.onclick = async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(invite.href);
      button.querySelector("use").setAttribute("href","#i-check");
      button.querySelector("span").textContent = "Copied";
      result.textContent = "Invite copied.";
      timer = setTimeout(() => {
        button.querySelector("use").setAttribute("href","#i-copy");
        button.querySelector("span").textContent = "Copy invite";
        result.textContent = "";
      }, 2200);
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(invite);
      result.textContent = "Copy the selected invite link.";
    }
  };
})();
