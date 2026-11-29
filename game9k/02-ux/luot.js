// Bản xem thử P02, màn hình "lượt chơi thử". Tệp này đóng vai máy chủ: nó giữ
// một lượt chơi thử mẫu trong bộ nhớ của trang, vẽ bảng người chơi theo trạng
// thái đang xem, và cộng sổ thu chi. Không có gì được lưu.
(function () {
  var preview = window.g9kPreview;
  var form = document.querySelector("[data-open]");
  var people = document.querySelector("[data-people]");
  if (!preview || !form || !people) return;

  // Địa chỉ mẫu. Tên miền thật của cổng chưa được chọn (issue #55).
  var BASE = "https://playtest.example/choi/";
  var TIMES = ["6:12", "2:48", "4:00", "3:05", "7:40"];
  var ERRORS = [0, 1, 0, 0, 0];
  var SAMPLE_REWARD = 100000;

  var lot = {
    fee: 3000000,
    mine: false,
    testers: [
      { name: "Người chơi A", token: "k7Qm2xVd9a" },
      { name: "Người chơi B", token: "p3Tz8LwN4c" },
      { name: "Người chơi C", token: "h9Rb5YeK1f" },
      { name: "Người chơi D", token: "m2Gs6UoJ7x" },
      { name: "Người chơi E", token: "v4Dn1HaP8q" },
    ],
  };
  var rewards = [];
  var typed = false;

  var said = document.querySelector("[data-said]");
  var feeEdit = document.getElementById("phi-sua");

  function out(name, text) {
    var el = document.querySelector('[data-out="' + name + '"]');
    if (el) el.textContent = text;
  }

  function digits(text) {
    var only = String(text).replace(/\D/g, "");
    return only ? parseInt(only, 10) : 0;
  }

  function dots(n) {
    return String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function money(n) {
    return (n < 0 ? "−" : "") + dots(n) + " ₫";
  }

  // Tình trạng của một người trong một trạng thái mẫu. Một người đã chơi xong
  // thì việc thu hồi đường dẫn không đổi được điều đó.
  function statusOf(view, i) {
    var tester = lot.testers[i];
    // Lượt đóng bằng nút thì giữ tình trạng của lúc đóng. Vào thẳng địa chỉ
    // "Đã đóng" thì là lượt mẫu, cả năm người đã chơi xong.
    var at = view === "closed" && lot.closedFrom ? lot.closedFrom : view;
    var done = at === "closed" || (at === "running" && i < 3);
    if (done) {
      var errors = ERRORS[i % ERRORS.length];
      return {
        done: true,
        text:
          "Đã chơi xong, " +
          TIMES[i % TIMES.length] +
          (errors ? ", " + errors + " lỗi của game" : ""),
      };
    }
    if (tester.revoked) return { text: "Đã thu hồi đường dẫn" };
    if (at === "running" && i === 3) return { text: "Đã mở, chưa chơi xong" };
    return { text: "Chưa mở đường dẫn" };
  }

  function cell(label) {
    var td = document.createElement("td");
    td.setAttribute("data-label", label);
    var box = document.createElement("div");
    td.appendChild(box);
    return td;
  }

  function button(text, name, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = text;
    b.setAttribute("data-" + name, i);
    return b;
  }

  function totals() {
    var paid = rewards.reduce(function (sum, n) {
      return sum + (n || 0);
    }, 0);
    out("fee", money(lot.fee));
    out("paid", money(paid));
    out("left", money(lot.fee - paid));
  }

  function draw(view) {
    if (["open", "running", "closed"].indexOf(view) === -1) return;
    if (!typed) {
      rewards = lot.testers.map(function (_, i) {
        return statusOf(view, i).done ? SAMPLE_REWARD : 0;
      });
    }

    people.textContent = "";
    var finished = 0;
    lot.testers.forEach(function (tester, i) {
      var status = statusOf(view, i);
      if (status.done) finished++;
      var row = document.createElement("tr");

      var head = document.createElement("th");
      head.scope = "row";
      head.textContent = tester.name;
      row.appendChild(head);

      var link = cell("Đường dẫn mời");
      link.firstChild.className = "invite";
      var code = document.createElement("code");
      code.className = "hash";
      code.textContent = BASE + tester.token;
      link.firstChild.appendChild(code);
      if (view !== "closed" && !tester.revoked) {
        var copy = button("Chép", "copy", i);
        copy.setAttribute("aria-label", "Chép đường dẫn của " + tester.name);
        link.firstChild.appendChild(copy);
      }
      row.appendChild(link);

      var state = cell("Tình trạng");
      state.firstChild.textContent = status.text;
      row.appendChild(state);

      var pay = cell("Thưởng đã trả");
      var label = document.createElement("label");
      label.className = "visually-hidden";
      label.htmlFor = "thuong-" + i;
      label.textContent =
        "Thưởng đã trả cho " + tester.name + ", tính bằng đồng";
      var input = document.createElement("input");
      input.className = "input input--money";
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.id = "thuong-" + i;
      input.setAttribute("data-reward", i);
      input.value = rewards[i] ? dots(rewards[i]) : "";
      pay.firstChild.appendChild(label);
      pay.firstChild.appendChild(input);
      row.appendChild(pay);

      var act = cell("Đường dẫn");
      if (view !== "closed" && !status.done) {
        var revoke = button(
          tester.revoked ? "Cấp lại" : "Thu hồi",
          "revoke",
          i
        );
        revoke.setAttribute(
          "aria-label",
          (tester.revoked
            ? "Cấp lại đường dẫn cho "
            : "Thu hồi đường dẫn của ") + tester.name
        );
        act.firstChild.appendChild(revoke);
      } else {
        act.firstChild.textContent =
          view === "closed" ? "Hết dùng được" : "Đã dùng xong";
      }
      row.appendChild(act);

      people.appendChild(row);
    });

    var progress =
      finished + " trên " + lot.testers.length + " người đã chơi xong";
    out("progress", progress);
    out("progress-closed", progress);
    feeEdit.value = dots(lot.fee);
    totals();
    closeAsk(false);
  }

  // Bảng người chơi: chép, thu hồi, ghi thưởng.
  people.addEventListener("click", function (event) {
    var copy = event.target.closest("[data-copy]");
    var revoke = event.target.closest("[data-revoke]");
    if (copy) {
      var tester = lot.testers[+copy.getAttribute("data-copy")];
      var address = BASE + tester.token;
      var fail = function () {
        var range = document.createRange();
        range.selectNodeContents(copy.parentNode.querySelector("code"));
        var selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        said.textContent =
          "Không chép tự động được. Đường dẫn của " +
          tester.name +
          " đã được chọn sẵn, hãy chép bằng bàn phím.";
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(address).then(function () {
          said.textContent = "Đã chép đường dẫn của " + tester.name + ".";
        }, fail);
      } else {
        fail();
      }
    }
    if (revoke) {
      var i = +revoke.getAttribute("data-revoke");
      lot.testers[i].revoked = !lot.testers[i].revoked;
      said.textContent = lot.testers[i].revoked
        ? "Đã thu hồi đường dẫn của " +
          lot.testers[i].name +
          ". Người đó không vào chơi được nữa."
        : "Đã cấp lại đường dẫn cho " + lot.testers[i].name + ".";
      draw(preview.view());
      people.querySelector('[data-revoke="' + i + '"]').focus();
    }
  });

  people.addEventListener("input", function (event) {
    var input = event.target.closest("[data-reward]");
    if (!input) return;
    typed = true;
    rewards[+input.getAttribute("data-reward")] = digits(input.value);
    totals();
  });

  // Rời một ô tiền thì ô đó hiện số có dấu chấm ngăn hàng nghìn.
  document.addEventListener("focusout", function (event) {
    var input = event.target;
    if (!input.classList || !input.classList.contains("input--money")) return;
    var n = digits(input.value);
    input.value = n ? dots(n) : "";
  });

  // Phí còn sửa được khi chưa phiên chơi nào bắt đầu (trạng thái "Vừa mở").
  feeEdit.addEventListener("input", function () {
    lot.fee = digits(feeEdit.value);
    totals();
  });

  // Đóng lượt: hỏi lại một lần.
  var closeButton = document.querySelector("[data-close]");
  var closeSure = document.querySelector("[data-close-sure]");
  function closeAsk(on) {
    closeSure.hidden = !on;
    closeButton.hidden = on;
  }
  closeButton.addEventListener("click", function () {
    closeAsk(true);
    closeSure.querySelector("[data-close-no]").focus();
  });
  closeSure
    .querySelector("[data-close-no]")
    .addEventListener("click", function () {
      closeAsk(false);
      closeButton.focus();
    });
  closeSure
    .querySelector("[data-close-yes]")
    .addEventListener("click", function () {
      said.textContent = "";
      lot.closedFrom = preview.view();
      preview.go("closed");
    });

  // Mở lượt từ biểu mẫu.
  function lines(id) {
    return document
      .getElementById(id)
      .value.split("\n")
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);
  }

  function check(id, ok) {
    var input = document.getElementById(id);
    document.getElementById(id + "-loi").hidden = ok;
    input.setAttribute("aria-invalid", ok ? "false" : "true");
    return ok ? null : input;
  }

  function token() {
    var letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var bytes = new Uint8Array(10);
    crypto.getRandomValues(bytes);
    return Array.prototype.map
      .call(bytes, function (b) {
        return letters[b % letters.length];
      })
      .join("");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var guide = document.getElementById("chi-dan").value.trim();
    var questions = lines("cau-hoi");
    var names = lines("nguoi-choi");
    var fee = digits(document.getElementById("phi").value);
    var wrong = [
      check("chi-dan", !!guide),
      check("cau-hoi", questions.length > 0),
      check("phi", fee > 0),
      check("nguoi-choi", names.length > 0),
    ].filter(Boolean);
    if (wrong.length) {
      wrong[0].focus();
      return;
    }

    var version = document.getElementById("phien-ban");
    var chosen = version.options[version.selectedIndex];
    lot = {
      fee: fee,
      mine: true,
      testers: names.map(function (name) {
        return { name: name, token: token() };
      }),
    };
    typed = false;
    out("game", chosen.getAttribute("data-game"));
    out("hash", chosen.value);
    out("opened", "Vừa xong");
    out("guide", guide);
    var list = document.querySelector('[data-out="questions"]');
    list.textContent = "";
    questions.forEach(function (question) {
      var item = document.createElement("li");
      item.textContent = question;
      list.appendChild(item);
    });
    said.textContent =
      "Đã mở lượt chơi thử và tạo " + names.length + " đường dẫn mời.";
    preview.go("open");
  });

  ["chi-dan", "cau-hoi", "phi", "nguoi-choi"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", function () {
      if (this.value.trim()) check(id, true);
    });
  });

  document.addEventListener("g9k:view", function (event) {
    draw(event.detail);
  });
  draw(preview.view());
})();
