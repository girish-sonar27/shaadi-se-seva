let foods = [
  {food: "Paneer, Dal, Roti", people: 50, place: "Nashik", claimed: false},
  {food: "Pulao, Gulab Jamun", people: 30, place: "Pune", claimed: false}
];

function showDonate() {
  document.getElementById("donate").style.display = "block";
  document.getElementById("list").style.display = "none";
}

function showList() {
  document.getElementById("list").style.display = "block";
  document.getElementById("donate").style.display = "none";
  renderList();
}

function addFood() {
  let food = document.getElementById("food").value;
  let people = document.getElementById("people").value;
  let place = document.getElementById("place").value;

  if(food == "" || people == "" || place == "") {
    alert("Pehle sab bharo bro!");
    return;
  }

  foods.push({food: food, people: people, place: place, claimed: false});
  alert("✅ Khana add ho gaya! NGO ko dikh jayega");
  showList();
}

function renderList() {
  let html = "";
  foods.forEach((item, index) => {
    html += `
      <div class="card">
        <h3>🍛 ${item.food}</h3>
        <p>👥 ${item.people} logo ke liye</p>
        <p>📍 ${item.place}</p>
        ${item.claimed 
          ? "<button disabled>✅ Claim Ho Gaya</button>" 
          : `<button onclick="claim(${index})">🙏 Claim Karo</button>`}
      </div>
    `;
  });
  document.getElementById("foodList").innerHTML = html;
}

function claim(index) {
  foods[index].claimed = true;
  alert("🎉 Claim ho gaya! Jaldi jao khana lene");
  renderList();
}