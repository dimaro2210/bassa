from rest_framework import serializers

from faculty.serializers import consented_photo_url

from .models import CandidateApplication, Election, ElectionConfig, ElectoralPosition


class ElectionConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = ElectionConfig
        fields = [
            "faculty_bank_name",
            "faculty_account_name",
            "faculty_account_number",
            "electoral_rules",
        ]


class BallotCandidateSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    # Per-candidate counts stay hidden until the Electoral Admin publishes
    # results, so nobody can watch the race while voting is open. Pass
    # show_results in the serializer context; it defaults to hidden.
    vote_count = serializers.SerializerMethodField()

    class Meta:
        model = CandidateApplication
        fields = [
            "id",
            "full_name",
            "matric_number",
            "department_name",
            "student_class",
            "cgpa",
            "office_status",
            "prior_office_details",
            "reasons_to_apply",
            "photo_url",
            "vote_count",
        ]

    def get_photo_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.photo, True)

    def get_vote_count(self, obj):
        if not self.context.get("show_results"):
            return None
        return getattr(obj, "vote_count", 0)


class ElectoralPositionSerializer(serializers.ModelSerializer):
    department_slug = serializers.CharField(source="department.slug", read_only=True, default=None)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    candidates = serializers.SerializerMethodField()
    total_votes = serializers.SerializerMethodField()
    voted_candidate_id = serializers.SerializerMethodField()

    class Meta:
        model = ElectoralPosition
        fields = [
            "id",
            "title",
            "description",
            "department_slug",
            "department_name",
            "level_requirement",
            "min_cgpa",
            "form_fee_naira",
            "rules",
            "candidates",
            "total_votes",
            "voted_candidate_id",
        ]

    def get_candidates(self, obj):
        approved = getattr(obj, "approved_candidates", None)
        if approved is None:
            approved = obj.applications.filter(screening_status="APPROVED", payment_status="PAID")
        return BallotCandidateSerializer(approved, many=True, context=self.context).data

    def get_total_votes(self, obj):
        approved = getattr(obj, "approved_candidates", None)
        if approved is not None:
            return sum(getattr(c, "vote_count", 0) for c in approved)
        return obj.votes.count()

    def get_voted_candidate_id(self, obj):
        user_votes = self.context.get("user_votes") or {}
        return user_votes.get(obj.id)


class ElectionSummarySerializer(serializers.ModelSerializer):
    election_type_label = serializers.CharField(source="get_election_type_display", read_only=True)
    position_count = serializers.IntegerField(read_only=True)
    candidate_count = serializers.IntegerField(read_only=True)
    total_votes_cast = serializers.IntegerField(read_only=True)

    class Meta:
        model = Election
        fields = [
            "id",
            "title",
            "slug",
            "election_type",
            "election_type_label",
            "session_label",
            "description",
            "nominations_open",
            "voting_open",
            "show_results",
            "starts_at",
            "ends_at",
            "position_count",
            "candidate_count",
            "total_votes_cast",
        ]


class ElectionDetailSerializer(serializers.ModelSerializer):
    election_type_label = serializers.CharField(source="get_election_type_display", read_only=True)
    positions = serializers.SerializerMethodField()

    class Meta:
        model = Election
        fields = [
            "id",
            "title",
            "slug",
            "election_type",
            "election_type_label",
            "session_label",
            "description",
            "nominations_open",
            "voting_open",
            "show_results",
            "starts_at",
            "ends_at",
            "positions",
        ]

    def get_positions(self, obj):
        positions = getattr(obj, "active_positions", obj.positions.filter(is_active=True))
        return ElectoralPositionSerializer(positions, many=True, context=self.context).data


class CandidateApplicationSerializer(serializers.ModelSerializer):
    position_title = serializers.CharField(source="position.title", read_only=True)
    election_title = serializers.CharField(source="position.election.title", read_only=True)
    election_type = serializers.CharField(source="position.election.election_type", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    screening_status_label = serializers.CharField(source="get_screening_status_display", read_only=True)
    payment_status_label = serializers.CharField(source="get_payment_status_display", read_only=True)
    payment_method_label = serializers.CharField(source="get_payment_method_display", read_only=True)
    office_status_label = serializers.CharField(source="get_office_status_display", read_only=True)

    class Meta:
        model = CandidateApplication
        fields = [
            "id",
            "position",
            "position_title",
            "election_title",
            "election_type",
            "full_name",
            "matric_number",
            "department_name",
            "student_class",
            "cgpa",
            "office_status",
            "office_status_label",
            "prior_office_details",
            "reasons_to_apply",
            "accepted_rules",
            "payment_method",
            "payment_method_label",
            "payment_reference",
            "amount_naira",
            "payment_status",
            "payment_status_label",
            "paid_to_account",
            "screening_status",
            "screening_status_label",
            "screening_notes",
            "created_at",
        ]
