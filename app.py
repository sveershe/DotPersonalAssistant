import os

from dotenv import load_dotenv
from flask import Flask, flash, redirect, render_template, request, url_for
import psycopg

import db

load_dotenv()

app = Flask(
    __name__,
    static_folder="static_folder/public/static",
    static_url_path="/static",
)

app.secret_key = os.environ.get("SECRET_KEY", "dev-only-change-me")
db.init_app(app)



@app.route("/")
def index():
    return render_template("dots.html")


@app.route("/clients")
def clients_page():
    conn = db.get_db()

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT student_id, first_name, last_name, gender,
                   height_in, weight_lb, med_hist, ai_trainer_id
            FROM public.client
            ORDER BY student_id;
            """
        )
        clients = cur.fetchall()

    return render_template("clients.html", clients=clients)


@app.route("/clients/add", methods=["GET", "POST"])
def add_client():
    conn = db.get_db()

    if request.method == "GET":
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT ai_trainer_id
                FROM public.aitrainer
                ORDER BY ai_trainer_id;
                """
            )
            trainers = cur.fetchall()

        return render_template("add_client.html", trainers=trainers)

    student_id = request.form.get("student_id", "").strip()
    first_name = request.form.get("first_name", "").strip()
    last_name = request.form.get("last_name", "").strip()
    gender = request.form.get("gender", "").strip() or None
    height = request.form.get("height_in", "").strip()
    weight = request.form.get("weight_lb", "").strip()
    med_hist = request.form.get("med_hist", "").strip() or None
    trainer_id = request.form.get("ai_trainer_id", "").strip()

    try:
        student_id = int(student_id)

        height = int(height) if height else None
        weight = int(weight) if weight else None
        trainer_id = int(trainer_id) if trainer_id else None
    except ValueError:
        flash("Student ID, height, weight, and trainer ID must be numbers.")
        return redirect(url_for("add_client"))

    if not first_name or not last_name:
        flash("First and last name are required.")
        return redirect(url_for("add_client"))

    if gender not in (None, "M", "F", "Nonbinary"):
        flash("Invalid gender.")
        return redirect(url_for("add_client"))

    if (height is not None and height <= 0) or (
        weight is not None and weight <= 0
    ):
        flash("Height and weight must be greater than zero.")
        return redirect(url_for("add_client"))

    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.client
                    (student_id, first_name, last_name, gender,
                     height_in, weight_lb, med_hist, ai_trainer_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
                """,
                (
                    student_id,
                    first_name,
                    last_name,
                    gender,
                    height,
                    weight,
                    med_hist,
                    trainer_id,
                ),
            )
        conn.commit()
    except psycopg.Error:
        conn.rollback()
        flash(
            "Could not add the client. Verify that the student ID is unique "
            "and that the AI trainer ID exists."
        )
        return redirect(url_for("add_client"))

    flash("Client added successfully.")
    return redirect(url_for("clients_page"))


@app.route("/workouts", methods=["GET", "POST"])
def workouts_page():
    conn = db.get_db()

    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS public.workout_plan (
                plan_id SERIAL PRIMARY KEY,
                student_id INTEGER NOT NULL,
                goal TEXT NOT NULL,
                plan_text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            );
            """
        )
    conn.commit()

    if request.method == "POST":
        student_id = request.form.get("student_id", "").strip()
        goal = request.form.get("goal", "").strip()

        if not student_id or not goal:
            flash("Select a client and a fitness goal.")
            return redirect(url_for("workouts_page"))

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT student_id, first_name, last_name, height_in,
                       weight_lb, med_hist
                FROM public.client
                WHERE student_id = %s;
                """,
                (int(student_id),),
            )
            client = cur.fetchone()

        if not client:
            flash("Client not found.")
            return redirect(url_for("workouts_page"))

        notes = []

        if client["med_hist"]:
            notes.append(
                f"Medical consideration: {client['med_hist']}. "
                "Get professional approval before high-impact exercise."
            )

        if client["height_in"] and client["weight_lb"]:
            height_m = client["height_in"] * 0.0254
            weight_kg = client["weight_lb"] * 0.453592
            bmi = weight_kg / (height_m * height_m)

            if bmi >= 30:
                notes.append(
                    "Use low-impact cardio and increase intensity gradually."
                )
            elif bmi >= 25:
                notes.append(
                    "Use moderate cardio and controlled strength training."
                )
            else:
                notes.append(
                    "Use balanced cardio and progressive strength training."
                )

        exercises = {
            "weight loss": [
                "Walk or cycle for 30 minutes",
                "Complete 3 rounds of squats, rows, and push-ups",
                "Stretch for 10 minutes",
            ],
            "muscle gain": [
                "Perform 4 sets of squats for 8–12 repetitions",
                "Perform 4 sets of rows for 8–12 repetitions",
                "Complete 3 sets of push-ups",
                "Complete 3 sets of core exercises",
            ],
            "endurance": [
                "Warm up for 10 minutes",
                "Complete 20–30 minutes of interval cardio",
                "Alternate moderate and easy intervals",
                "Cool down for 10 minutes",
            ],
            "mobility": [
                "Walk easily for 5 minutes",
                "Perform hip, shoulder, spine, and ankle mobility exercises",
                "Hold each stretch for 20–30 seconds",
            ],
        }

        workout_items = exercises.get(goal, exercises["mobility"])

        plan = (
            f"Personalized {goal.title()} workout for "
            f"{client['first_name']} {client['last_name']}. "
            + " ".join(notes)
            + " "
            + ". ".join(workout_items)
            + "."
        )

        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.workout_plan
                    (student_id, goal, plan_text)
                VALUES (%s, %s, %s);
                """,
                (int(student_id), goal, plan),
            )
        conn.commit()

        flash("Personalized workout generated and saved.")
        return redirect(url_for("workouts_page"))

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT student_id, first_name, last_name
            FROM public.client
            ORDER BY student_id;
            """
        )
        clients = cur.fetchall()

        cur.execute(
            """
            SELECT wp.student_id, c.first_name, c.last_name,
                   wp.goal, wp.plan_text, wp.created_at
            FROM public.workout_plan AS wp
            JOIN public.client AS c
              ON c.student_id = wp.student_id
            ORDER BY wp.created_at DESC;
            """
        )
        workout_plans = cur.fetchall()

    return render_template(
        "workouts.html",
        clients=clients,
        workout_plans=workout_plans,
    )


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)